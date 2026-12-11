use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard, OnceLock, PoisonError, Weak};
use std::thread;
use std::time::{Duration, Instant};

use basalt_model::{FeedStatus, Location, PostIdentifier, Session, Site, Snapshot};
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::WebviewBuilder;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, Runtime, Url, Webview, WebviewUrl, Window};

use crate::error::EngineError;
use crate::placement::Placement;
use crate::session;
use crate::state::State;

const INTERFACE: &str = "interface";
const SITE: &str = "site";
const SNAPSHOT: &str = "snapshot";
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const SCROLL_TO_END: &str = "window.scrollTo(0, document.documentElement.scrollHeight)";
const WATCH_INTERVAL: Duration = Duration::from_millis(500);
const LOAD_MORE_TIMEOUT: Duration = Duration::from_secs(8);

struct Shared<S: Site, R: Runtime> {
    site: S,
    handle: AppHandle<R>,
    state: Mutex<State>,
    window: OnceLock<Window<R>>,
    webview: OnceLock<Webview<R>>,
}

pub struct Engine<S: Site, R: Runtime = tauri::Wry> {
    shared: Arc<Shared<S, R>>,
}

impl<S: Site, R: Runtime> Engine<S, R> {
    pub fn new(site: S, handle: AppHandle<R>, storage: PathBuf) -> Self {
        Self {
            shared: Arc::new(Shared {
                site,
                handle,
                state: Mutex::new(State::new(storage)),
                window: OnceLock::new(),
                webview: OnceLock::new(),
            }),
        }
    }

    pub fn attach(&self, window: &Window<R>) -> Result<(), EngineError> {
        let address = Url::parse(self.shared.site.timeline())?;
        let (position, size) = Placement::Hidden.frame(logical_size(window)?);
        let builder = WebviewBuilder::new(SITE, WebviewUrl::External(address))
            .initialization_script(self.shared.site.hook())
            .user_agent(USER_AGENT)
            .background_throttling(BackgroundThrottlingPolicy::Disabled)
            .focused(false);
        let webview = window.add_child(builder, position, size)?;
        let _ = self.shared.window.set(window.clone());
        let _ = self.shared.webview.set(webview);
        watch(Arc::downgrade(&self.shared));
        self.shared.place()
    }

    pub fn snapshot(&self) -> Snapshot {
        self.shared.state().snapshot()
    }

    pub fn sign_in(&self) -> Result<(), EngineError> {
        let webview = self.shared.webview()?;
        let is_on_sign_in = webview
            .url()
            .is_ok_and(|address| self.shared.site.locate(address.as_str()) == Location::SignIn);
        if !is_on_sign_in {
            webview.navigate(Url::parse(self.shared.site.sign_in())?)?;
        }
        self.shared
            .update(|state| state.session = Session::SigningIn);
        self.shared.place()
    }

    pub fn cancel_sign_in(&self) -> Result<(), EngineError> {
        self.shared
            .update(|state| state.session = Session::SignedOut);
        self.shared.place()
    }

    pub fn capture(&self, address: &str, body: &str) {
        let started = Instant::now();
        match self.shared.site.read(address, body) {
            Ok(Some(page)) => {
                let count = page.entries.len();
                self.shared.update(|state| {
                    state.generation += 1;
                    state.store.receive(&page);
                    state.status = FeedStatus::Ready;
                    state.session = Session::SignedIn;
                });
                if self.shared.place().is_err() {
                    log::warn!("site placement failed after capture");
                }
                log::info!(
                    "captured page entries={count} elapsed_ms={}",
                    started.elapsed().as_millis()
                );
            }
            Ok(None) => {}
            Err(_) => log::warn!("captured page unreadable"),
        }
    }

    pub fn load_more(&self) -> Result<(), EngineError> {
        let started = self.shared.update(|state| {
            if state.status != FeedStatus::Ready {
                return None;
            }
            state.status = FeedStatus::LoadingMore;
            state.generation += 1;
            Some(state.generation)
        });
        let Some(generation) = started else {
            return Ok(());
        };
        if let Err(error) = self
            .shared
            .webview()
            .and_then(|webview| Ok(webview.eval(SCROLL_TO_END)?))
        {
            self.shared.settle(generation);
            return Err(error);
        }
        let shared = Arc::downgrade(&self.shared);
        thread::spawn(move || {
            thread::sleep(LOAD_MORE_TIMEOUT);
            if let Some(shared) = shared.upgrade() {
                shared.settle(generation);
            }
        });
        Ok(())
    }

    pub fn permalink(&self, post: &PostIdentifier) -> Option<String> {
        self.shared.state().permalink(post)
    }

    pub fn set_theme(&self, theme: String) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_theme(theme))?)
    }

    pub fn set_words(&self, source: String, words: Vec<String>) {
        self.shared
            .update(|state| state.rules.set_words(source, words));
    }

    pub fn resize(&self) -> Result<(), EngineError> {
        self.shared.place()
    }
}

impl<S: Site, R: Runtime> Shared<S, R> {
    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn update<Output>(&self, change: impl FnOnce(&mut State) -> Output) -> Output {
        let mut state = self.state();
        let output = change(&mut state);
        if self
            .handle
            .emit_to(INTERFACE, SNAPSHOT, &state.snapshot())
            .is_err()
        {
            log::warn!("snapshot not delivered");
        }
        output
    }

    fn webview(&self) -> Result<&Webview<R>, EngineError> {
        self.webview.get().ok_or(EngineError::Unattached)
    }

    fn place(&self) -> Result<(), EngineError> {
        let window = self.window.get().ok_or(EngineError::Unattached)?;
        let placement = Placement::for_session(self.state().session);
        let (position, size) = placement.frame(logical_size(window)?);
        let webview = self.webview()?;
        webview.set_position(position)?;
        webview.set_size(size)?;
        let focused = match placement {
            Placement::Covering => Some(webview.clone()),
            Placement::Hidden => self.handle.get_webview(INTERFACE),
        };
        if let Some(focused) = focused {
            focused.set_focus()?;
        }
        Ok(())
    }

    fn settle(&self, generation: u64) {
        self.update(|state| {
            if state.generation == generation && state.status == FeedStatus::LoadingMore {
                state.status = FeedStatus::Ready;
            }
        });
    }

    fn observe(&self, location: Location) {
        let is_unchanged = {
            let state = self.state();
            session::from_location(state.session, location) == state.session
        };
        if is_unchanged {
            return;
        }
        self.update(|state| state.session = session::from_location(state.session, location));
        if self.place().is_err() {
            log::warn!("site placement failed after a session change");
        }
    }
}

fn logical_size<R: Runtime>(window: &Window<R>) -> Result<LogicalSize<f64>, EngineError> {
    Ok(window.inner_size()?.to_logical(window.scale_factor()?))
}

fn watch<S: Site, R: Runtime>(shared: Weak<Shared<S, R>>) {
    thread::spawn(move || {
        loop {
            thread::sleep(WATCH_INTERVAL);
            let Some(shared) = shared.upgrade() else {
                break;
            };
            let address = shared.webview().ok().and_then(|webview| webview.url().ok());
            if let Some(address) = address {
                shared.observe(shared.site.locate(address.as_str()));
            }
        }
    });
}
