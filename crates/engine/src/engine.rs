use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, OnceLock, PoisonError, Weak};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

use basalt_model::{
    AccountSummary, Action, AssistantSettings, Connection, DigestRules, FilterPreview,
    FilterSettings, Found, HomeTab, Landing, Layout, Location, NotificationsTab, Person, Portrait,
    Position, Post, PostIdentifier, Preferences, Published, Session, Signal, Site, Surface,
};
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::WebviewBuilder;
use tauri::{AppHandle, Emitter, LogicalSize, Manager, Runtime, Url, Webview, WebviewUrl, Window};

use crate::action::{Begun, Step};
use crate::delivery::{Delivery, delay};
use crate::error::EngineError;
use crate::feed::Arrival;
use crate::font::{FontLibrary, font_catalog};
use crate::home::HomeFile;
use crate::outbox::Outbox;
use crate::placement::Placement;
use crate::position::Deadline;
use crate::pursuit::{self, Pursuit};
use crate::refresh::{self, Refresh};
use crate::roster;
use crate::state::State;
use crate::storage::Storage;
use crate::tray::{MenuBarItem, Popover, ScreenBounds, badge};

const INTERFACE: &str = "interface";
pub const SITE: &str = "site";
const TRAY: &str = "tray";
const UPDATE: &str = "update";
pub const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const SCROLL_TO_END: &str = r#"(() => {
  const move = (top) => {
    window.scrollTo(0, top);
    window.dispatchEvent(new Event("scroll"));
  };
  const height = () => document.documentElement.scrollHeight;
  move(Math.max(0, height() - 2 * window.innerHeight));
  setTimeout(() => move(height()), 100);
})();"#;
const SCROLL_TO_TOP: &str = r#"(() => {
  window.scrollTo(0, 0);
  window.dispatchEvent(new Event("scroll"));
})();"#;
const WATCH_INTERVAL: Duration = Duration::from_millis(500);
const LOAD_MORE_PATIENCE: Duration = Duration::from_secs(4);
const OPEN_PATIENCE: Duration = Duration::from_secs(8);
const ACTION_PATIENCE: Duration = Duration::from_secs(20);
const ACTION_HOLD: Duration = Duration::from_secs(120);
const RECONNECT_PATIENCE: Duration = Duration::from_secs(8);
const DELIVERY_PATIENCE: Duration = Duration::from_secs(1);

struct Shared<S: Site, R: Runtime> {
    site: S,
    handle: AppHandle<R>,
    label: String,
    profile: [u8; 16],
    is_active: AtomicBool,
    state: Mutex<State>,
    outbox: Mutex<Outbox>,
    delivery: Arc<Delivery>,
    window: OnceLock<Window<R>>,
    webview: OnceLock<Webview<R>>,
    position_deadline: Mutex<Deadline>,
    history_deadline: Mutex<Deadline>,
    home: Mutex<HomeFile>,
    home_deadline: Mutex<Deadline>,
    menu_bar: Mutex<MenuBar>,
}

#[derive(Default)]
struct MenuBar {
    count: Option<String>,
    is_drawn: bool,
    watch: Option<Box<dyn Fn(Option<String>) + Send>>,
}

pub struct Engine<S: Site, R: Runtime = tauri::Wry> {
    shared: Arc<Shared<S, R>>,
}

impl<S: Site, R: Runtime> Engine<S, R> {
    pub fn new(site: S, handle: AppHandle<R>, storage: Storage, account: &str) -> Self {
        let started = Instant::now();
        let home = HomeFile::open(&storage.account);
        let mut state = State::new(storage);
        let mut resumed = 0;
        let saved_at = home.saved_at();
        for tab in [HomeTab::ForYou, HomeTab::Following] {
            resumed += home.entries(tab).len();
            state.resume(tab, home.entries(tab).to_vec(), saved_at);
        }
        log::info!(
            "home resumed entries={resumed} elapsed_ms={}",
            started.elapsed().as_millis()
        );
        let outbox = Outbox::new(state.snapshot());
        let shared = Arc::new(Shared {
            site,
            handle,
            label: format!("{SITE}-{account}"),
            profile: roster::profile(account),
            is_active: AtomicBool::new(false),
            state: Mutex::new(state),
            outbox: Mutex::new(outbox),
            delivery: Arc::new(Delivery::default()),
            window: OnceLock::new(),
            webview: OnceLock::new(),
            position_deadline: Mutex::new(Deadline::default()),
            history_deadline: Mutex::new(Deadline::default()),
            home: Mutex::new(home),
            home_deadline: Mutex::new(Deadline::default()),
            menu_bar: Mutex::new(MenuBar::default()),
        });
        deliver(&shared);
        Self { shared }
    }

    pub fn attach(&self, window: &Window<R>) -> Result<(), EngineError> {
        if self.shared.webview.get().is_some() {
            return Ok(());
        }
        let address = Url::parse(self.shared.site.timeline())?;
        let (position, size) = Placement::Hidden.frame(logical_size(window)?);
        let hook = self.shared.site.hook().map_err(|_| EngineError::Site)?;
        let builder = WebviewBuilder::new(&self.shared.label, WebviewUrl::External(address))
            .initialization_script(hook)
            .user_agent(USER_AGENT)
            .background_throttling(BackgroundThrottlingPolicy::Disabled)
            .profile_identifier(self.shared.profile)
            .focused(false);
        let webview = window.add_child(builder, position, size)?;
        let _ = self.shared.window.set(window.clone());
        let _ = self.shared.webview.set(webview);
        watch(Arc::downgrade(&self.shared));
        poll(Arc::downgrade(&self.shared));
        self.shared.place()
    }

    pub fn is_attached(&self) -> bool {
        self.shared.webview.get().is_some()
    }

    pub fn label(&self) -> &str {
        &self.shared.label
    }

    pub fn snapshot(&self) -> Published {
        self.shared.outbox().published()
    }

    pub fn revision(&self) -> u32 {
        self.shared.outbox().revision()
    }

    pub fn activate(&self, revision: u32) -> Result<(), EngineError> {
        self.shared.is_active.store(true, Ordering::Release);
        self.shared
            .menu_bar
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .is_drawn = false;
        let snapshot = self.shared.state().snapshot();
        self.shared.outbox().restart(revision, snapshot);
        self.shared.delivery.request();
        self.shared.place()
    }

    pub fn deactivate(&self) {
        self.shared.is_active.store(false, Ordering::Release);
        if self.is_attached() && self.shared.hide().is_err() {
            log::warn!("hidden site window not moved out of sight");
        }
    }

    pub fn close(&self) {
        self.shared.is_active.store(false, Ordering::Release);
        if let Ok(webview) = self.shared.webview()
            && webview.close().is_err()
        {
            log::warn!("hidden site window not closed");
        }
    }

    pub fn set_accounts(&self, accounts: Vec<AccountSummary>) {
        if self.shared.state().set_accounts(accounts) {
            self.shared.delivery.request();
        }
    }

    pub fn connection(&self) -> Connection {
        self.shared.state().connection()
    }

    pub fn reload(&self) -> Result<(), EngineError> {
        let webview = self.shared.webview()?;
        Ok(webview.navigate(Url::parse(self.shared.site.timeline())?)?)
    }

    pub fn unread(&self) -> u32 {
        self.shared.state().unread_notifications()
    }

    pub fn viewer(&self) -> Option<String> {
        self.shared.state().viewer().map(String::from)
    }

    pub fn identity(&self) -> Option<Portrait> {
        let state = self.shared.state();
        let handle = state.viewer()?.to_owned();
        state.portrait(&handle)
    }

    pub fn sign_in(&self) -> Result<(), EngineError> {
        let webview = self.shared.webview()?;
        let is_on_sign_in = webview
            .url()
            .is_ok_and(|address| self.shared.site.locate(address.as_str()) == Location::SignIn);
        if !is_on_sign_in {
            webview.navigate(Url::parse(self.shared.site.sign_in())?)?;
        }
        self.shared.choose(Session::SigningIn)
    }

    pub fn cancel_sign_in(&self) -> Result<(), EngineError> {
        self.shared.choose(Session::SignedOut)
    }

    pub fn retry_connection(&self) -> Result<(), EngineError> {
        if !self.shared.update(State::try_again) {
            return Ok(());
        }
        log::info!("connection retry started");
        self.shared.give_up_reconnecting_later();
        self.shared.navigate()
    }

    pub fn open(&self, surface: Surface) -> Result<(), EngineError> {
        self.shared.update(|state| state.open(surface));
        self.shared.schedule_history();
        self.shared.navigate()
    }

    pub fn keep(&self, surfaces: Vec<Surface>) {
        self.shared.update(|state| state.keep(surfaces));
    }

    pub fn show(&self, landing: Landing) -> Result<(), EngineError> {
        self.shared.reveal()?;
        match landing {
            Landing::Window => Ok(()),
            Landing::Home => {
                let surface = self.shared.state().home_surface();
                self.open(surface)
            }
            Landing::Notifications => self.open(Surface::notifications(NotificationsTab::All)),
            Landing::Digest => {
                self.open_digest();
                Ok(())
            }
        }
    }

    pub fn pause_updates(&self) {
        self.shared
            .update(|state| state.pause_updates(SystemTime::now()));
        log::info!("updates paused");
    }

    pub fn resume_updates(&self) {
        self.shared.update(State::resume_updates);
        log::info!("updates resumed");
    }

    pub fn popover(&self, item: MenuBarItem, screen: ScreenBounds) -> Popover {
        let tray = self.shared.state().tray();
        let height = Popover::height(tray.notifications.len(), tray.missed.is_some());
        Popover::place(item, screen, height)
    }

    pub fn watch_menu_bar(&self, watch: impl Fn(Option<String>) + Send + 'static) {
        self.shared
            .menu_bar
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .watch = Some(Box::new(watch));
        self.shared.delivery.request();
    }

    pub fn record_article(&self) {
        if self.shared.update(State::record_article) {
            self.shared.schedule_history();
        }
    }

    pub fn filter_history(&self, query: String) {
        self.shared.update(|state| state.filter_history(query));
    }

    pub fn clear_history(&self) -> Result<(), EngineError> {
        let mut deadline = self
            .shared
            .history_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        self.shared.update(State::clear_history);
        let outcome = self.shared.write_history();
        deadline.clear();
        outcome
    }

    pub fn set_history_paused(&self, is_paused: bool) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.set_history_paused(is_paused))?)
    }

    pub fn finish_onboarding(&self) -> Result<(), EngineError> {
        Ok(self.shared.update(State::finish_onboarding)?)
    }

    fn flush_history(&self) -> Result<(), EngineError> {
        let mut deadline = self
            .shared
            .history_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let outcome = self.shared.write_history();
        deadline.clear();
        outcome
    }

    pub fn act(&self, action: Action) {
        match self.shared.update(|state| state.act(action)) {
            Begun::Ignored => {
                log::info!("action ignored");
                return;
            }
            Begun::Withdrawn => {
                log::info!("action withdrawn before it ran");
                return;
            }
            Begun::Queued => {}
        }
        if self.shared.state().can_send() {
            self.shared.advance();
        } else {
            log::info!("action waits for the session");
        }
    }

    pub fn capture(&self, address: &str, body: &str) {
        if let Some(signal) = self.shared.site.signal(address, body) {
            self.shared.receive_signal(signal);
            return;
        }
        let Some(generation) = self.shared.state().capture_generation() else {
            return;
        };
        if let Some(diagnosis) = self.shared.site.diagnosis(address) {
            log::info!("site diagnosis {diagnosis}");
            return;
        }
        if let Some(confirmation) = self.shared.site.confirm(address, body) {
            let settled = self.shared.update(|state| {
                (state.capture_generation() == Some(generation))
                    .then(|| state.confirm(&confirmation))
                    .flatten()
            });
            log::info!(
                "action confirmation captured is_settled={}",
                settled.is_some()
            );
            if let Some(token) = settled {
                self.shared.hold(token);
                self.shared.advance();
            }
            return;
        }
        let started = Instant::now();
        match self.shared.site.read(address, body) {
            Ok(Some(capture)) => {
                let arrival = self
                    .shared
                    .update(|state| state.receive_capture(generation, &capture));
                let read = started.elapsed();
                let portraits = self.shared.site.portraits(body);
                let remembered = portraits.len();
                self.shared
                    .state()
                    .remember_portraits(generation, portraits);
                log::info!(
                    "captured page operation={} arrival={arrival:?} entries={} portraits={remembered} elapsed_ms={} portraits_ms={}",
                    self.operation_name(address),
                    capture.page.entries.len(),
                    read.as_millis(),
                    (started.elapsed() - read).as_millis()
                );
                self.shared.schedule_history();
                if arrival != Arrival::Ignored && matches!(capture.surface, Surface::Home { .. }) {
                    self.shared.save_home_later();
                }
            }
            Ok(None) => log::info!(
                "captured response not read operation={} {}",
                self.operation_name(address),
                self.shared.site.shape(address, body)
            ),
            Err(_) => log::warn!(
                "captured page unreadable operation={} {}",
                self.operation_name(address),
                self.shared.site.shape(address, body)
            ),
        }
    }

    fn operation_name(&self, address: &str) -> String {
        self.shared
            .site
            .operation(address)
            .unwrap_or_else(|| "unknown".into())
    }

    pub fn load_more(&self) {
        let Some(generation) = self.shared.update(State::begin_load_more) else {
            return;
        };
        log::info!("load more started");
        let request = Request {
            shared: Arc::downgrade(&self.shared),
            generation,
            started: Instant::now(),
        };
        thread::spawn(move || {
            pursuit::pursue(&request);
            if let Some(shared) = request.shared.upgrade() {
                shared
                    .state()
                    .finish_pursuit(request.generation, Instant::now());
            }
        });
    }

    pub fn permalink(&self, post: &PostIdentifier) -> Option<String> {
        self.shared.state().permalink(post)
    }

    pub fn portrait(&self, handle: &str) -> Option<Portrait> {
        self.shared.state().portrait(handle)
    }

    pub fn find(&self, query: &str) -> Found {
        self.shared.state().find(query)
    }

    pub fn people(&self, prefix: &str, limit: usize) -> Vec<Person> {
        self.shared
            .state()
            .people(prefix, limit, |handle| self.shared.site.person(handle))
    }

    pub fn export(
        &self,
        identifiers: &[PostIdentifier],
        format: crate::ExportFormat,
    ) -> Result<String, EngineError> {
        self.shared.state().export(identifiers, format)
    }

    pub fn export_thread(&self) -> Result<String, EngineError> {
        self.shared.state().export_thread()
    }

    pub fn cached_feed(
        &self,
        surface: &Surface,
    ) -> Result<Option<Vec<basalt_model::Post>>, EngineError> {
        let state = self.shared.signed_in()?;
        Ok(state.cached_feed(surface))
    }

    pub fn cached_post(
        &self,
        identifier: &PostIdentifier,
    ) -> Result<Option<basalt_model::CachedPost>, EngineError> {
        let state = self.shared.signed_in()?;
        Ok(state.cached_post(identifier))
    }

    pub fn cached_thread(
        &self,
        identifier: &PostIdentifier,
    ) -> Result<Option<Vec<basalt_model::Post>>, EngineError> {
        let state = self.shared.state();
        if state.session() != Session::SignedIn {
            return Err(EngineError::SignedOut);
        }
        Ok(state.cached_thread(identifier))
    }

    pub fn cached_feed_metadata(
        &self,
        surface: &Surface,
    ) -> Result<Option<crate::FeedMetadata>, EngineError> {
        let state = self.shared.signed_in()?;
        Ok(state.cached_feed_metadata(surface))
    }

    pub fn post(&self, identifier: &PostIdentifier) -> Result<Option<Post>, EngineError> {
        let state = self.shared.signed_in()?;
        Ok(state.post(identifier))
    }

    pub fn translate(&self, post: PostIdentifier) -> bool {
        self.shared.update(|state| state.translate(post))
    }

    pub fn finish_translation(&self, post: &PostIdentifier, text: String) {
        self.shared
            .update(|state| state.finish_translation(post, text));
    }

    pub fn fail_translation(&self, post: &PostIdentifier) {
        self.shared.update(|state| state.fail_translation(post));
    }

    pub fn parent(&self, identifier: &PostIdentifier) -> Result<Option<Post>, EngineError> {
        let state = self.shared.signed_in()?;
        Ok(state.parent(identifier))
    }

    pub fn missed(&self, tab: HomeTab) -> Result<Vec<Post>, EngineError> {
        let state = self.shared.signed_in()?;
        Ok(state.missed(tab))
    }

    pub fn preferences(&self) -> Preferences {
        self.shared.state().preferences.current().clone()
    }

    pub fn set_assistant(&self, settings: AssistantSettings) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_assistant(settings))?)
    }

    pub fn consent_assistant(&self) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.consent_assistant())?)
    }

    pub fn set_theme(&self, theme: String) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_theme(theme))?)
    }

    pub fn set_accent(&self, accent: String) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_accent(accent))?)
    }

    pub fn set_font(&self, font: String) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_font(font))?)
    }

    pub fn set_code_font(&self, code_font: String) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_code_font(code_font))?)
    }

    pub fn keep_available_fonts(&self, library: &impl FontLibrary) -> Result<(), EngineError> {
        if library.families().is_empty() {
            return Ok(());
        }
        let catalog = font_catalog(library);
        if self
            .shared
            .state()
            .preferences
            .keep_available_fonts(&catalog)?
        {
            self.shared.delivery.request();
        }
        Ok(())
    }

    pub fn set_text_size(&self, text_size: String) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_text_size(text_size))?)
    }

    pub fn set_disabled_plugins(&self, disabled_plugins: Vec<String>) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.preferences.set_disabled_plugins(disabled_plugins))?)
    }

    pub fn set_layout(&self, layout: Layout) -> Result<(), EngineError> {
        Ok(self.shared.update(|state| state.set_layout(layout))?)
    }

    pub fn remember_position(&self, surface: Surface, positions: Vec<Position>) {
        let mut deadline = self
            .shared
            .position_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let mut state = self.shared.state();
        let Some(is_seen_changed) = state.remember_position(&surface, positions) else {
            return;
        };
        if is_seen_changed {
            self.shared.delivery.request();
        }
        drop(state);
        let is_new = deadline.schedule(Instant::now());
        drop(deadline);
        if is_new {
            let shared = Arc::downgrade(&self.shared);
            thread::spawn(move || save_position(shared));
        }
        self.shared.save_home_later();
    }

    pub fn acknowledge_restore(&self, surface: Surface) {
        self.shared
            .update(|state| state.acknowledge_restore(&surface));
    }

    pub fn flush(&self) -> Result<(), EngineError> {
        let mut deadline = self
            .shared
            .position_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let positions = deadline.flush(|| self.shared.state().save_reading());
        drop(deadline);
        self.shared
            .home_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clear();
        let home = self.shared.save_home();
        let history = self.flush_history();
        positions?;
        home?;
        history
    }

    pub fn open_digest(&self) {
        let (missed, elapsed) = self.shared.update(|state| {
            let started = Instant::now();
            (state.open_digest(), started.elapsed())
        });
        if let Some(missed) = missed {
            log::info!(
                "digest opened missed={missed} elapsed_us={}",
                elapsed.as_micros()
            );
        }
    }

    pub fn close_digest(&self) {
        self.shared.update(State::close_digest);
    }

    pub fn set_digest_rules(&self, rules: DigestRules) -> Result<(), EngineError> {
        Ok(self.shared.update(|state| state.set_digest_rules(rules))?)
    }

    pub fn mark_digest_seen(&self) -> Result<(), EngineError> {
        Ok(self.shared.update(State::mark_digest_seen)?)
    }

    pub fn set_filters(&self, filters: FilterSettings) -> Result<(), EngineError> {
        Ok(self.shared.update(|state| state.set_filters(filters))?)
    }

    pub fn filter_preview(&self) -> FilterPreview {
        self.shared.state().filter_preview()
    }

    pub fn set_words(&self, source: String, words: Vec<String>) {
        self.shared.update(|state| state.set_words(source, words));
    }

    pub fn set_hidden(&self, identifier: String, is_hidden: bool) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.set_hidden(identifier, is_hidden))?)
    }

    pub fn set_collapsed(&self, post: PostIdentifier, is_collapsed: bool) {
        self.shared
            .update(|state| state.set_collapsed(post, is_collapsed));
    }

    pub fn set_muted(&self, handle: String, is_muted: bool) -> Result<(), EngineError> {
        Ok(self
            .shared
            .update(|state| state.set_muted(handle, is_muted))?)
    }

    pub fn resize(&self) -> Result<(), EngineError> {
        self.shared.place()
    }
}

fn save_history<S: Site, R: Runtime>(shared: Weak<Shared<S, R>>) {
    loop {
        let Some(shared) = shared.upgrade() else {
            return;
        };
        let mut deadline = shared
            .history_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let Some(remaining) = deadline.remaining(Instant::now()) else {
            return;
        };
        if remaining.is_zero() {
            if shared.write_history().is_err() {
                log::warn!("history not saved");
            }
            deadline.clear();
            return;
        }
        drop(deadline);
        drop(shared);
        thread::sleep(remaining);
    }
}

fn save_position<S: Site, R: Runtime>(shared: Weak<Shared<S, R>>) {
    loop {
        let Some(shared) = shared.upgrade() else {
            return;
        };
        let mut deadline = shared
            .position_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let Some(remaining) = deadline.remaining(Instant::now()) else {
            return;
        };
        if remaining.is_zero() {
            if shared.state().save_reading().is_err() {
                log::warn!("reading position not saved");
            }
            deadline.clear();
            return;
        }
        drop(deadline);
        drop(shared);
        thread::sleep(remaining);
    }
}

fn save_home<S: Site, R: Runtime>(shared: Weak<Shared<S, R>>) {
    loop {
        let Some(shared) = shared.upgrade() else {
            return;
        };
        let mut deadline = shared
            .home_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let Some(remaining) = deadline.remaining(Instant::now()) else {
            return;
        };
        if remaining.is_zero() {
            deadline.clear();
            drop(deadline);
            if shared.save_home().is_err() {
                log::warn!("home not saved");
            }
            return;
        }
        drop(deadline);
        drop(shared);
        thread::sleep(remaining);
    }
}

impl<S: Site, R: Runtime> Shared<S, R> {
    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn outbox(&self) -> MutexGuard<'_, Outbox> {
        self.outbox.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn home(&self) -> MutexGuard<'_, HomeFile> {
        self.home.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn save_home_later(self: &Arc<Self>) {
        let is_new = self
            .home_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .schedule(Instant::now());
        if is_new {
            let shared = Arc::downgrade(self);
            thread::spawn(move || save_home(shared));
        }
    }

    fn save_home(&self) -> std::io::Result<()> {
        let started = Instant::now();
        let (generation, windows) = {
            let state = self.state();
            (state.session_generation(), state.home_windows())
        };
        let entries: usize = windows.iter().map(|(_, entries)| entries.len()).sum();
        let saved_at = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .ok()
            .map(|elapsed| elapsed.as_secs());
        if self.home().save(generation, saved_at, windows)? {
            log::info!(
                "home saved entries={entries} elapsed_ms={}",
                started.elapsed().as_millis()
            );
        }
        Ok(())
    }

    fn forget_home(&self) {
        let generation = self.state().session_generation();
        if self.home().forget(generation).is_err() {
            log::warn!("home not forgotten");
        }
    }

    fn signed_in(&self) -> Result<MutexGuard<'_, State>, EngineError> {
        let state = self.state();
        if state.session() != Session::SignedIn {
            return Err(EngineError::SignedOut);
        }
        Ok(state)
    }

    fn update<Output>(&self, change: impl FnOnce(&mut State) -> Output) -> Output {
        let output = change(&mut self.state());
        self.delivery.request();
        output
    }

    fn send(&self) {
        self.delivery.take();
        if !self.is_active.load(Ordering::Acquire) {
            return;
        }
        let snapshot = self.state().snapshot();
        self.count(badge(
            snapshot.unread_notifications,
            snapshot.tray.paused_until.is_some(),
        ));
        let Some(update) = self.outbox().update(snapshot) else {
            return;
        };
        if self.handle.emit_to(INTERFACE, UPDATE, &update).is_err() {
            log::warn!("snapshot update not delivered");
        }
        if self.handle.emit_to(TRAY, UPDATE, &update).is_err() {
            log::warn!("snapshot update not delivered to the menu bar");
        }
    }

    fn count(&self, count: Option<String>) {
        let mut menu_bar = self.menu_bar.lock().unwrap_or_else(PoisonError::into_inner);
        let Some(watch) = menu_bar.watch.as_ref() else {
            return;
        };
        if menu_bar.is_drawn && menu_bar.count == count {
            return;
        }
        watch(count.clone());
        menu_bar.count = count;
        menu_bar.is_drawn = true;
    }

    fn reveal(&self) -> Result<(), EngineError> {
        let window = self.window.get().ok_or(EngineError::Unattached)?;
        window.show()?;
        window.set_focus()?;
        Ok(())
    }

    fn schedule_history(self: &Arc<Self>) {
        if !self.state().history.is_unsaved() {
            return;
        }
        let is_new = self
            .history_deadline
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .schedule(Instant::now());
        if is_new {
            let shared = Arc::downgrade(self);
            thread::spawn(move || save_history(shared));
        }
    }

    fn write_history(&self) -> Result<(), EngineError> {
        let Some(unsaved) = self.state().history.unsaved() else {
            return Ok(());
        };
        let started = Instant::now();
        let bytes = unsaved.write()?;
        self.state().history.saved(unsaved.revision);
        log::info!(
            "history saved bytes={bytes} elapsed_ms={}",
            started.elapsed().as_millis()
        );
        Ok(())
    }

    fn webview(&self) -> Result<&Webview<R>, EngineError> {
        self.webview.get().ok_or(EngineError::Unattached)
    }

    fn hide(&self) -> Result<(), EngineError> {
        let window = self.window.get().ok_or(EngineError::Unattached)?;
        let (position, size) = Placement::Hidden.frame(logical_size(window)?);
        let webview = self.webview()?;
        webview.set_position(position)?;
        webview.set_size(size)?;
        Ok(())
    }

    fn place(&self) -> Result<(), EngineError> {
        if !self.is_active.load(Ordering::Acquire) {
            return self.hide();
        }
        let window = self.window.get().ok_or(EngineError::Unattached)?;
        let placement = Placement::for_session(self.state().session());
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

    fn choose(&self, session: Session) -> Result<(), EngineError> {
        self.update(|state| state.choose(session));
        log::info!("session chosen session={session:?}");
        self.place()
    }

    fn receive_signal(self: &Arc<Self>, signal: Signal) {
        match signal {
            Signal::Viewer { handle } => {
                let is_another_reader = self.update(|state| {
                    state.capture_generation().is_some() && state.set_viewer(handle)
                });
                log::info!("viewer captured is_another_reader={is_another_reader}");
                if is_another_reader {
                    self.forget_home();
                }
            }
            Signal::Connection { is_online } => {
                let connection = if is_online {
                    Connection::Online
                } else {
                    Connection::Offline
                };
                if !self.update(|state| state.set_connection(connection)) {
                    return;
                }
                log::info!("connection reported connection={connection:?}");
                if is_online {
                    self.advance();
                }
            }
            Signal::Unread { count } => {
                if self.update(|state| {
                    state.capture_generation().is_some() && state.set_unread_notifications(count)
                }) {
                    log::info!("unread notifications reported count={count}");
                }
            }
        }
    }

    fn give_up_reconnecting_later(self: &Arc<Self>) {
        let shared = Arc::downgrade(self);
        thread::spawn(move || {
            thread::sleep(RECONNECT_PATIENCE);
            if let Some(shared) = shared.upgrade()
                && shared.update(State::give_up_reconnecting)
            {
                log::info!("connection retry ended without a page");
            }
        });
    }

    fn observe(self: &Arc<Self>, location: Location) {
        let session = {
            let mut state = self.state();
            if !state.observe(location) {
                return;
            }
            state.session()
        };
        self.delivery.request();
        log::info!("session observed session={session:?}");
        if session == Session::SignedOut && location == Location::SignIn {
            self.forget_home();
        }
        if session == Session::SignedIn {
            self.arrive();
        } else if self.place().is_err() {
            log::warn!("site placement failed after a session change");
        }
    }

    fn arrive(self: &Arc<Self>) {
        if self.place().is_err() {
            log::warn!("site placement failed after signing in");
        }
        self.advance();
    }

    fn navigate(self: &Arc<Self>) -> Result<(), EngineError> {
        let (surface, session) = {
            let state = self.state();
            (state.surface().clone(), state.session())
        };
        if session != Session::SignedIn || surface == Surface::History {
            return Ok(());
        }
        if self.state().connection() == Connection::Offline {
            log::info!("navigation paused while offline");
            self.update(|state| state.give_up_opening(&surface));
            return Ok(());
        }
        let Ok(navigation) = self.site.navigation(&surface) else {
            self.update(|state| state.give_up_opening(&surface));
            return Err(EngineError::Unreachable);
        };
        let script = format!(
            "({})({});",
            self.site.navigator(),
            serde_json::to_string(&navigation)?
        );
        self.webview()?.eval(script)?;
        log::info!("navigation started");
        let shared = Arc::downgrade(self);
        thread::spawn(move || {
            thread::sleep(OPEN_PATIENCE);
            if let Some(shared) = shared.upgrade()
                && shared.update(|state| state.give_up_opening(&surface))
            {
                log::info!("navigation ended without a page");
            }
        });
        Ok(())
    }

    fn advance(self: &Arc<Self>) {
        if !self.state().can_send() {
            return;
        }
        let step = self.state().next_action();
        match step {
            Step::Busy => {}
            Step::Idle => {
                if self.navigate().is_err() {
                    log::warn!("navigation failed after the last action");
                }
            }
            Step::Run { token, action } => {
                if self.perform(&action).is_err() {
                    log::warn!("action script failed");
                    self.update(|state| state.abandon(token));
                    self.hold(token);
                    self.advance();
                    return;
                }
                log::info!("action started");
                self.wait_for_confirmation(token);
            }
        }
    }

    fn perform(&self, action: &Action) -> Result<(), EngineError> {
        let script = format!(
            "({})({});",
            self.site.actor(),
            serde_json::to_string(action)?
        );
        Ok(self.webview()?.eval(script)?)
    }

    fn wait_for_confirmation(self: &Arc<Self>, token: u64) {
        let shared = Arc::downgrade(self);
        let started = Instant::now();
        thread::spawn(move || {
            thread::sleep(ACTION_PATIENCE);
            if let Some(shared) = shared.upgrade()
                && shared.update(|state| state.abandon(token))
            {
                log::info!(
                    "action ended without a confirmation elapsed_ms={}",
                    started.elapsed().as_millis()
                );
                shared.hold(token);
                shared.advance();
            }
        });
    }

    fn hold(self: &Arc<Self>, token: u64) {
        let shared = Arc::downgrade(self);
        thread::spawn(move || {
            thread::sleep(ACTION_HOLD);
            if let Some(shared) = shared.upgrade()
                && shared.update(|state| state.release(token))
            {
                log::info!("action outcome released");
            }
        });
    }

    fn scroll_to_end(&self) -> Result<(), EngineError> {
        Ok(self.webview()?.eval(SCROLL_TO_END)?)
    }

    fn scroll_to_top(&self) -> Result<(), EngineError> {
        Ok(self.webview()?.eval(SCROLL_TO_TOP)?)
    }

    fn is_window_visible(&self) -> bool {
        self.window
            .get()
            .is_some_and(|window| window.is_visible().unwrap_or(false))
    }
}

struct Tick<'a, S: Site, R: Runtime> {
    shared: &'a Shared<S, R>,
    generation: u64,
}

impl<S: Site, R: Runtime> Refresh for Tick<'_, S, R> {
    fn is_signed_in(&self) -> bool {
        self.shared.state().can_send()
    }

    fn is_home(&self) -> bool {
        self.shared
            .state()
            .can_refresh(self.generation, Instant::now())
    }

    fn is_paused(&self) -> bool {
        self.shared.state().are_updates_paused(SystemTime::now())
    }

    fn scroll_to_top(&self) -> bool {
        let state = self.shared.state();
        state.can_refresh(self.generation, Instant::now())
            && !state.are_updates_paused(SystemTime::now())
            && self.shared.scroll_to_top().is_ok()
    }
}

struct Request<S: Site, R: Runtime> {
    shared: Weak<Shared<S, R>>,
    generation: u64,
    started: Instant,
}

impl<S: Site, R: Runtime> Request<S, R> {
    fn elapsed(&self) -> u128 {
        self.started.elapsed().as_millis()
    }
}

impl<S: Site, R: Runtime> Pursuit for Request<S, R> {
    fn is_waiting(&self) -> bool {
        self.shared
            .upgrade()
            .is_some_and(|shared| shared.state().is_loading_more(self.generation))
    }

    fn scroll(&self) -> bool {
        let is_scrolled = self
            .shared
            .upgrade()
            .is_some_and(|shared| shared.scroll_to_end().is_ok());
        if is_scrolled {
            log::info!("load more scrolled elapsed_ms={}", self.elapsed());
        } else {
            log::warn!("load more scroll failed elapsed_ms={}", self.elapsed());
        }
        is_scrolled
    }

    fn wait(&self) {
        thread::sleep(LOAD_MORE_PATIENCE);
    }

    fn give_up(&self) {
        let Some(shared) = self.shared.upgrade() else {
            return;
        };
        if shared.update(|state| state.settle(self.generation)) {
            log::info!(
                "load more ended without a page elapsed_ms={}",
                self.elapsed()
            );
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

fn deliver<S: Site, R: Runtime>(shared: &Arc<Shared<S, R>>) {
    let requests = Arc::clone(&shared.delivery);
    let shared = Arc::downgrade(shared);
    thread::spawn(move || {
        let mut sent = None;
        while shared.strong_count() > 0 {
            if !requests.wait(DELIVERY_PATIENCE) {
                continue;
            }
            thread::sleep(delay(sent, Instant::now()));
            let Some(shared) = shared.upgrade() else {
                break;
            };
            shared.send();
            sent = Some(Instant::now());
        }
    });
}

fn poll<S: Site, R: Runtime>(shared: Weak<Shared<S, R>>) {
    thread::spawn(move || {
        let mut asked = Instant::now();
        while let Some(generation) = shared
            .upgrade()
            .map(|shared| shared.state().refresh_generation())
        {
            thread::sleep(refresh::READING);
            let Some(shared) = shared.upgrade() else {
                break;
            };
            if !refresh::is_due(asked.elapsed(), shared.is_window_visible()) {
                continue;
            }
            asked = Instant::now();
            if refresh::refresh(&Tick {
                shared: &*shared,
                generation,
            }) {
                log::info!("refresh asked the site for newer posts");
            }
        }
    });
}
