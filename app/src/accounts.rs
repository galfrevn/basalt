use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, MutexGuard, OnceLock, PoisonError};
use std::thread;
use std::time::{Duration, Instant, SystemTime};

use basalt_contract::Contract;
use basalt_engine::{Count, EngineError, Inactive, Roster, Storage, count, profile};
use basalt_model::{Account, AccountSummary};
use tauri::{AppHandle, Window};

use crate::Core;

const WATCH_INTERVAL: Duration = Duration::from_secs(10);

type MenuBar = Arc<dyn Fn(Option<String>) + Send + Sync>;

pub struct Accounts {
    handle: AppHandle,
    root: PathBuf,
    window: OnceLock<Window>,
    roster: Mutex<Roster>,
    engines: Mutex<HashMap<String, Arc<Core>>>,
    asked: Mutex<HashMap<String, Instant>>,
    menu_bar: OnceLock<MenuBar>,
    started: Instant,
}

impl Accounts {
    pub fn open(handle: AppHandle, root: PathBuf) -> Arc<Self> {
        let roster = Roster::open(root.clone(), SystemTime::now());
        let active = String::from(roster.active());
        let accounts = Arc::new(Self {
            handle,
            root,
            window: OnceLock::new(),
            engines: Mutex::new(HashMap::new()),
            asked: Mutex::new(HashMap::new()),
            menu_bar: OnceLock::new(),
            roster: Mutex::new(roster),
            started: Instant::now(),
        });
        accounts.engine(&active);
        accounts
    }

    pub fn attach(self: &Arc<Self>, window: &Window) -> Result<(), EngineError> {
        let _ = self.window.set(window.clone());
        let active = self.active();
        active.attach(window)?;
        active.activate(self.next_revision())?;
        self.publish();
        watch(self);
        Ok(())
    }

    pub fn watch_menu_bar(&self, watch: impl Fn(Option<String>) + Send + Sync + 'static) {
        let watch: MenuBar = Arc::new(watch);
        if self.menu_bar.set(Arc::clone(&watch)).is_err() {
            return;
        }
        for engine in self.each() {
            let watch = Arc::clone(&watch);
            engine.watch_menu_bar(move |count| watch(count));
        }
    }

    pub fn active(&self) -> Arc<Core> {
        let identifier = String::from(self.roster().active());
        self.engine(&identifier)
    }

    pub fn of_webview(&self, label: &str) -> Option<Arc<Core>> {
        self.engines()
            .values()
            .find(|engine| engine.label() == label)
            .map(Arc::clone)
    }

    pub fn each(&self) -> Vec<Arc<Core>> {
        self.engines().values().map(Arc::clone).collect()
    }

    pub fn switch(&self, identifier: &str) -> Result<(), EngineError> {
        self.roster().activate(identifier);
        let next = self.engine(identifier);
        for engine in self.each() {
            if engine.label() != next.label() {
                engine.deactivate();
            }
        }
        if let Some(window) = self.window.get() {
            next.attach(window)?;
        }
        next.activate(self.next_revision())?;
        self.publish();
        log::info!("account switched");
        Ok(())
    }

    pub fn add(&self) -> Result<(), EngineError> {
        let account = self.roster().add(SystemTime::now());
        self.switch(&account.identifier)?;
        log::info!("account added count={}", self.roster().accounts().len());
        self.active().sign_in()
    }

    pub fn sign_out(&self, identifier: &str) -> Result<(), EngineError> {
        let engine = self.engines().get(identifier).map(Arc::clone);
        if let Some(engine) = engine {
            if engine.flush().is_err() {
                log::warn!("reading state not saved before signing out");
            }
            engine.close();
        }
        let active = self.roster().remove(identifier, SystemTime::now());
        self.engines().remove(identifier);
        self.asked().remove(identifier);
        forget(self.handle.clone(), identifier);
        self.switch(&active)?;
        log::info!("account signed out");
        Ok(())
    }

    pub fn publish(&self) {
        let mut roster = self.roster();
        for (identifier, engine) in self.engines().iter() {
            let Some(handle) = engine.viewer() else {
                continue;
            };
            let portrait = engine.identity();
            roster.identify(
                identifier,
                handle,
                portrait.as_ref().map(|portrait| portrait.name.clone()),
                portrait.and_then(|portrait| portrait.avatar),
            );
        }
        let active = String::from(roster.active());
        let unread = self.unread();
        let summaries: Vec<AccountSummary> = roster
            .accounts()
            .iter()
            .map(|account| summarize(account, &active, &unread))
            .collect();
        drop(roster);
        self.engine(&active).set_accounts(summaries);
    }

    fn unread(&self) -> HashMap<String, u32> {
        self.engines()
            .iter()
            .map(|(identifier, engine)| (identifier.clone(), engine.unread()))
            .collect()
    }

    fn engine(&self, identifier: &str) -> Arc<Core> {
        let mut engines = self.engines();
        if let Some(engine) = engines.get(identifier) {
            return Arc::clone(engine);
        }
        let engine = Arc::new(Core::new(
            Contract,
            self.handle.clone(),
            Storage::of(&self.root, identifier),
            identifier,
        ));
        if let Some(watch) = self.menu_bar.get() {
            let watch = Arc::clone(watch);
            engine.watch_menu_bar(move |count| watch(count));
        }
        engines.insert(String::from(identifier), Arc::clone(&engine));
        engine
    }

    fn next_revision(&self) -> u32 {
        self.engines()
            .values()
            .map(|engine| engine.revision())
            .max()
            .unwrap_or_default()
            .wrapping_add(1)
    }

    fn count_unread(&self) {
        let is_window_visible = self
            .window
            .get()
            .is_some_and(|window| window.is_visible().unwrap_or(false));
        let connection = self.active().connection();
        let active = String::from(self.roster().active());
        let identifiers: Vec<String> = self
            .roster()
            .accounts()
            .iter()
            .map(|account| account.identifier.clone())
            .filter(|identifier| identifier != &active)
            .collect();
        for identifier in identifiers {
            let engine = self.engine(&identifier);
            let inactive = Inactive {
                connection,
                is_window_visible,
                is_attached: engine.is_attached(),
                started: self.started,
                asked_at: self.asked().get(&identifier).copied(),
            };
            let asked = match count(&inactive, Instant::now()) {
                Count::Wait => continue,
                Count::Open => match self.window.get() {
                    Some(window) => engine.attach(window),
                    None => continue,
                },
                Count::Reload => engine.reload(),
            };
            if asked.is_err() {
                log::warn!("inactive account could not be asked for its unread count");
                continue;
            }
            self.asked().insert(identifier, Instant::now());
            log::info!("inactive account asked for its unread count");
        }
        self.publish();
    }

    fn roster(&self) -> MutexGuard<'_, Roster> {
        self.roster.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn engines(&self) -> MutexGuard<'_, HashMap<String, Arc<Core>>> {
        self.engines.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn asked(&self) -> MutexGuard<'_, HashMap<String, Instant>> {
        self.asked.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn summarize(account: &Account, active: &str, unread: &HashMap<String, u32>) -> AccountSummary {
    AccountSummary {
        is_active: account.identifier == active,
        unread: unread.get(&account.identifier).copied().unwrap_or_default(),
        account: account.clone(),
    }
}

fn forget(handle: AppHandle, identifier: &str) {
    let identifier = profile(identifier);
    tauri::async_runtime::spawn(async move {
        if handle.remove_profile(identifier).await.is_err() {
            log::warn!("browsing data of the account that signed out not removed");
        }
    });
}

fn watch(accounts: &Arc<Accounts>) {
    let watched = Arc::downgrade(accounts);
    thread::spawn(move || {
        loop {
            thread::sleep(WATCH_INTERVAL);
            let Some(accounts) = watched.upgrade() else {
                return;
            };
            accounts.count_unread();
        }
    });
}
