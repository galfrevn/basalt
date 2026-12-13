use std::collections::{HashMap, HashSet};
use std::iter;
use std::time::{Duration, Instant, SystemTime};

use basalt_model::{
    AccountSummary, Action, ActionKind, Author, AuthorIdentifier, Capture, CaughtUp, Confirmation,
    Connection, Counts, Delivery, DigestRules, Entry, EntryIdentifier, Feed, FeedStatus,
    FilterPreview, FilterSettings, Filtered, Found, Fragment, Header, HomeTab, KeptFeed, Location,
    MutedAccount, NotificationsTab, Page, Person, Portrait, Position, Post, PostEntry,
    PostIdentifier, Session, Snapshot, Surface, Tray, Trend, Visit,
};

use crate::action::{Begun, Failure, Ledger, Step, Wish, apply, inverse, is_sendable, posts_in};
use crate::conversation::Outline;
use crate::day::Counters;
use crate::digest::{self, Selection};
use crate::feed::{Arrival, Cache, Slot};
use crate::filter::{Place, Rules, Tally, Verdicts};
use crate::find;
use crate::history::History;
use crate::home::window;
use crate::mentions;
use crate::people;
use crate::portrait::Portraits;
use crate::preferences::PreferencesFile;
use crate::session::Watch;
use crate::storage::Storage;
use crate::translation::Translations;
use crate::tray::{self, Pause};

const RESTORE_CANDIDATES: usize = 3;
const PREVIEWED: usize = 200;
const HISTORY_PLUGIN: &str = "history";
const CONVERSATION_PLUGIN: &str = "conversation";
const DIGEST_PLUGIN: &str = "digest";
const DIGEST_TABS: [HomeTab; 2] = [HomeTab::Following, HomeTab::ForYou];

fn home_index(tab: HomeTab) -> usize {
    match tab {
        HomeTab::ForYou => 0,
        HomeTab::Following => 1,
    }
}

fn first_visible(
    rules: &Rules,
    place: Place,
    entries: &[Entry],
    positions: &[Position],
) -> Option<Position> {
    positions
        .iter()
        .find(|position| {
            entries.iter().any(|entry| {
                entry.identifier() == &position.identifier && rules.reason(entry, place).is_none()
            })
        })
        .cloned()
}

fn epoch_seconds(instant: SystemTime) -> Option<u64> {
    instant
        .duration_since(SystemTime::UNIX_EPOCH)
        .ok()
        .map(|elapsed| elapsed.as_secs())
}

fn published_now() -> String {
    crate::history::stamp(SystemTime::now())
}

fn draft(
    token: u64,
    parent: &PostIdentifier,
    author: Author,
    text: String,
    created_at: String,
) -> PostEntry {
    let identifier = format!("draft-{token}");
    PostEntry {
        identifier: EntryIdentifier(identifier.clone()),
        post: Post {
            identifier: PostIdentifier(identifier),
            author,
            created_at,
            text: vec![Fragment::Text { text }],
            media: Vec::new(),
            counts: Counts::default(),
            quote: None,
            is_quote_unavailable: false,
            preview: None,
            poll: None,
            permalink: String::new(),
            language: None,
            is_sensitive: false,
            is_liked: false,
            is_reposted: false,
            is_bookmarked: false,
        },
        reply_to: Some(parent.clone()),
        reposted_by: None,
        is_promoted: false,
        is_pinned: false,
        line: None,
    }
}

pub struct State {
    session: Session,
    connection: Connection,
    session_generation: u64,
    feeds: Cache,
    portraits: Portraits,
    trends: Vec<Trend>,
    trends_updated_at: Option<SystemTime>,
    watch: Watch,
    generation: u64,
    refresh_generation: u64,
    pursuits: HashSet<u64>,
    refresh_after: Option<Instant>,
    viewer: Option<String>,
    ledger: Ledger,
    restore_candidates: [Vec<Position>; 2],
    pending_visit: Option<Surface>,
    history_query: String,
    pub history: History,
    visit_baseline: Option<String>,
    digest: Option<Selection>,
    unread_notifications: u32,
    pause: Pause,
    verdicts: Verdicts,
    tally: Tally,
    translations: Translations,
    accounts: Vec<AccountSummary>,
    counters: Counters,
    pub rules: Rules,
    pub preferences: PreferencesFile,
}

impl State {
    pub fn new(storage: Storage) -> Self {
        let history = History::open(&storage.account);
        let tally = Tally::open(&storage.account);
        let counters = Counters::open(&storage.account);
        let preferences = PreferencesFile::open(&storage);
        let mut rules = Rules::new();
        let restore_candidates = [HomeTab::ForYou, HomeTab::Following]
            .map(|tab| preferences.current().reading(tab).positions.clone());
        rules.adopt(&preferences.current().filters);
        rules.set_hidden(preferences.current().hidden_posts.clone());
        rules.set_muted(&preferences.current().muted);
        rules.advance(SystemTime::now());
        Self {
            session: Session::Starting,
            connection: Connection::default(),
            session_generation: 0,
            feeds: Cache::new(Surface::default()),
            portraits: Portraits::default(),
            trends: Vec::new(),
            trends_updated_at: None,
            watch: Watch::default(),
            generation: 0,
            refresh_generation: 0,
            pursuits: HashSet::new(),
            refresh_after: None,
            viewer: None,
            ledger: Ledger::default(),
            restore_candidates,
            pending_visit: None,
            history_query: String::new(),
            history,
            visit_baseline: preferences.current().caught_up_at.clone(),
            digest: None,
            unread_notifications: 0,
            pause: Pause::default(),
            verdicts: Verdicts::default(),
            tally,
            translations: Translations::default(),
            accounts: Vec::new(),
            counters,
            rules,
            preferences,
        }
    }

    pub fn resume(&mut self, tab: HomeTab, entries: Vec<Entry>, saved_at: Option<SystemTime>) {
        if entries.is_empty() {
            return;
        }
        self.feeds.restore(Surface::Home { tab }, entries, saved_at);
        self.request_restore(tab);
        self.session = Session::Resuming;
    }

    pub fn home_windows(&self) -> Vec<(HomeTab, Vec<Entry>)> {
        let preferences = self.preferences.current();
        [HomeTab::ForYou, HomeTab::Following]
            .into_iter()
            .filter_map(|tab| {
                let entries = self.feeds.get(&Surface::Home { tab })?.store.entries();
                let anchor = preferences
                    .layout
                    .is_reading_position_remembered
                    .then(|| preferences.reading(tab).positions.first())
                    .flatten()
                    .map(|position| &position.identifier);
                (!entries.is_empty()).then(|| (tab, window(entries, anchor)))
            })
            .collect()
    }

    pub fn session_generation(&self) -> u64 {
        self.session_generation
    }

    pub fn set_hidden(&mut self, identifier: String, is_hidden: bool) -> std::io::Result<()> {
        self.preferences.set_hidden(identifier, is_hidden)?;
        self.rules
            .set_hidden(self.preferences.current().hidden_posts.clone());
        self.prune_restores();
        Ok(())
    }

    pub fn set_collapsed(&mut self, post: PostIdentifier, is_collapsed: bool) {
        let slot = self.feeds.current_mut();
        if !matches!(slot.surface, Surface::Post { .. }) {
            return;
        }
        if is_collapsed {
            slot.collapsed.insert(post);
        } else {
            slot.collapsed.remove(&post);
        }
    }

    pub fn set_layout(&mut self, layout: basalt_model::Layout) -> std::io::Result<()> {
        let is_remembered = layout.is_reading_position_remembered;
        self.preferences.set_layout(layout)?;
        if !is_remembered {
            self.restore_candidates = [Vec::new(), Vec::new()];
            for slot in self.feeds.slots_mut() {
                slot.restore = None;
            }
        }
        Ok(())
    }

    pub fn set_muted(&mut self, handle: String, is_muted: bool) -> std::io::Result<()> {
        if is_muted {
            self.preferences.mute(MutedAccount::new(
                handle,
                Some(crate::history::stamp(SystemTime::now())),
            ))?;
        } else {
            self.preferences.unmute(&handle)?;
        }
        self.rules.set_muted(&self.preferences.current().muted);
        self.prune_restores();
        Ok(())
    }

    pub fn set_filters(&mut self, filters: FilterSettings) -> std::io::Result<()> {
        self.preferences.set_filters(filters)?;
        self.rules.adopt(&self.preferences.current().filters);
        self.prune_restores();
        Ok(())
    }

    pub fn filter_preview(&self) -> FilterPreview {
        let entries = self
            .feeds
            .get(&Surface::Home {
                tab: HomeTab::ForYou,
            })
            .map(|slot| slot.store.entries())
            .unwrap_or_default();
        self.rules.preview(&entries[..entries.len().min(PREVIEWED)])
    }

    pub fn set_words(&mut self, source: String, words: Vec<String>) {
        self.rules.set_words(source, words);
        self.prune_restores();
    }

    fn prune_restores(&mut self) {
        for slot in self.feeds.slots_mut() {
            if let Some(position) = &slot.restore
                && first_visible(
                    &self.rules,
                    Place::of(&slot.surface),
                    slot.store.entries(),
                    std::slice::from_ref(position),
                )
                .is_none()
            {
                slot.restore = None;
            }
        }
    }

    pub fn session(&self) -> Session {
        self.session
    }

    pub fn set_viewer(&mut self, viewer: String) -> bool {
        let is_another_reader = self
            .viewer
            .as_deref()
            .is_some_and(|known| !known.eq_ignore_ascii_case(&viewer));
        if is_another_reader {
            self.session_generation = self.session_generation.wrapping_add(1);
            self.forget();
        }
        self.viewer = Some(viewer);
        is_another_reader
    }

    pub fn connection(&self) -> Connection {
        self.connection
    }

    pub fn set_connection(&mut self, connection: Connection) -> bool {
        if self.connection == connection {
            return false;
        }
        self.connection = connection;
        true
    }

    pub fn try_again(&mut self) -> bool {
        self.connection == Connection::Offline && self.set_connection(Connection::Reconnecting)
    }

    pub fn give_up_reconnecting(&mut self) -> bool {
        self.connection == Connection::Reconnecting && self.set_connection(Connection::Offline)
    }

    pub fn can_send(&self) -> bool {
        self.session == Session::SignedIn && self.connection == Connection::Online
    }

    pub fn viewer(&self) -> Option<&str> {
        self.viewer.as_deref()
    }

    pub fn set_accounts(&mut self, accounts: Vec<AccountSummary>) -> bool {
        if self.accounts == accounts {
            return false;
        }
        self.accounts = accounts;
        true
    }

    pub fn unread_notifications(&self) -> u32 {
        self.unread_notifications
    }

    pub fn set_unread_notifications(&mut self, count: u32) -> bool {
        if self.unread_notifications == count {
            return false;
        }
        self.unread_notifications = count;
        true
    }

    pub fn pause_updates(&mut self, now: SystemTime) {
        self.pause.begin(now);
    }

    pub fn resume_updates(&mut self) {
        self.pause.end();
    }

    pub fn are_updates_paused(&self, now: SystemTime) -> bool {
        self.pause.is_paused(now)
    }

    pub fn surface(&self) -> &Surface {
        &self.feeds.current().surface
    }

    pub fn choose(&mut self, session: Session) {
        self.watch.restart();
        if session != self.session && session == Session::SignedOut {
            self.session_generation = self.session_generation.wrapping_add(1);
        }
        if session == Session::SignedOut {
            self.forget();
        }
        self.session = session;
    }

    pub fn observe(&mut self, location: Location) -> bool {
        let next = self.watch.observe(self.session, location);
        if next == self.session {
            return false;
        }
        if next == Session::SignedOut {
            self.session_generation = self.session_generation.wrapping_add(1);
            self.forget();
        }
        self.session = next;
        true
    }

    fn forget(&mut self) {
        self.feeds = self.feeds.emptied();
        self.portraits = Portraits::default();
        self.ledger = Ledger::default();
        self.unread_notifications = 0;
    }

    pub fn open(&mut self, surface: Surface) {
        let is_changed = self.surface() != &surface;
        let are_both_shown = self.feeds.is_kept(self.surface()) && self.feeds.is_kept(&surface);
        if is_changed {
            self.refresh_generation += 1;
        }
        let is_visit = match &surface {
            Surface::Post { .. } | Surface::Profile { .. } => true,
            Surface::Search { query, .. } => !query.trim().is_empty(),
            _ => false,
        };
        if matches!(surface, Surface::Notifications { .. }) {
            self.unread_notifications = 0;
        }
        self.pending_visit = (is_visit && self.is_recording()).then(|| surface.clone());
        if self.pending_visit.is_some() || surface == Surface::History {
            self.history.load();
        }
        self.feeds.open(surface);
        let current = self.feeds.current_mut();
        if is_changed
            && !are_both_shown
            && let Some(position) = first_visible(
                &self.rules,
                Place::of(&current.surface),
                current.store.entries(),
                &current.positions,
            )
        {
            current.restore = Some(position);
        }
        self.settle_visit();
    }

    pub fn record_article(&mut self) -> bool {
        let Surface::Post { identifier } = self.surface() else {
            return false;
        };
        let thread = self.thread().unwrap_or_default();
        let Some(post) = thread.iter().find(|post| &post.identifier == identifier) else {
            return false;
        };
        if !self.is_recording() {
            return false;
        }
        let visit = Visit::Article {
            post: post.clone(),
            parts: u32::try_from(thread.len()).unwrap_or(u32::MAX),
        };
        self.history.record(visit, SystemTime::now());
        true
    }

    pub fn filter_history(&mut self, query: String) {
        self.history_query = query;
    }

    pub fn clear_history(&mut self) {
        self.pending_visit = None;
        self.history.clear();
    }

    pub fn set_history_paused(&mut self, is_paused: bool) -> std::io::Result<()> {
        self.preferences.set_history_paused(is_paused)?;
        if is_paused {
            self.pending_visit = None;
        }
        Ok(())
    }

    pub fn finish_onboarding(&mut self) -> std::io::Result<()> {
        self.preferences.finish_onboarding()
    }

    fn is_recording(&self) -> bool {
        let preferences = self.preferences.current();
        !preferences.is_history_paused
            && !preferences
                .disabled_plugins
                .iter()
                .any(|identifier| identifier == HISTORY_PLUGIN)
    }

    fn settle_visit(&mut self) {
        if !self.is_recording() {
            self.pending_visit = None;
        }
        let visit = match &self.pending_visit {
            Some(Surface::Post { identifier }) => {
                self.known_post(identifier).map(|post| Visit::Post { post })
            }
            Some(Surface::Profile { handle, .. }) => self
                .known_author(handle)
                .map(|author| Visit::Profile { author }),
            Some(Surface::Search { query, .. }) => Some(Visit::Search {
                query: query.clone(),
            }),
            _ => None,
        };
        if let Some(visit) = visit {
            self.pending_visit = None;
            self.history.record(visit, SystemTime::now());
        }
    }

    fn known_post(&self, identifier: &PostIdentifier) -> Option<Post> {
        self.feeds
            .entries()
            .find_map(|entry| {
                let post = match entry {
                    Entry::Post(entry) => Some(&entry.post),
                    Entry::Notification(entry) => entry.notification.post.as_ref(),
                    _ => None,
                }?;
                iter::once(post)
                    .chain(post.quote.as_deref())
                    .find(|candidate| &candidate.identifier == identifier)
            })
            .or_else(|| self.history.post(identifier))
            .cloned()
    }

    fn known_author(&self, handle: &str) -> Option<Author> {
        let Some(profile) = self
            .feeds
            .profiles()
            .find(|profile| profile.handle.eq_ignore_ascii_case(handle))
        else {
            return self.history.author(handle).cloned();
        };
        Some(Author {
            identifier: profile.identifier.clone(),
            name: profile.name.clone(),
            handle: profile.handle.clone(),
            avatar: profile.avatar.clone(),
            is_verified: profile.is_verified,
            joined_at: None,
        })
    }

    pub fn keep(&mut self, surfaces: Vec<Surface>) {
        self.feeds.keep(surfaces);
    }

    pub fn receive(&mut self, capture: &Capture) -> Arrival {
        self.connection = Connection::Online;
        if let Some(Header::Profile(profile)) = &capture.header {
            self.portraits.remember([Portrait::from(profile)]);
        }
        if !capture.trends.is_empty() {
            if self.trends != capture.trends {
                self.trends_updated_at = Some(SystemTime::now());
            }
            self.trends = capture.trends.clone();
            if capture.page == Page::default() {
                return Arrival::Ignored;
            }
        }
        let surface = match (&capture.surface, &capture.profile_identifier) {
            (Surface::Profile { tab, .. }, Some(identifier)) => {
                let Some(handle) = self.feeds.profile_handle(identifier) else {
                    return Arrival::Ignored;
                };
                Surface::Profile {
                    handle: handle.to_string(),
                    tab: *tab,
                }
            }
            (Surface::Profile { handle, .. }, None) if handle.is_empty() => {
                return Arrival::Ignored;
            }
            (surface, _) => surface.clone(),
        };
        let arrival = self
            .feeds
            .receive(surface.clone(), &capture.page, capture.header.as_ref());
        if let Surface::Home { tab } = surface
            && arrival == Arrival::Replace
            && !capture.page.is_placeholder
        {
            self.request_restore(tab);
        }
        if arrival != Arrival::Ignored {
            self.count_filtered(Place::of(&surface), &capture.page.entries);
        }
        for post in capture.page.entries.iter().flat_map(posts_in) {
            self.ledger.agree(post);
        }
        for action in self.ledger.effects() {
            let (identifier, kind) = (action.identifier(), action.kind());
            self.feeds.each_post(|post| {
                if &post.identifier == identifier {
                    apply(post, kind);
                }
            });
        }
        self.settle_visit();
        arrival
    }

    fn count_filtered(&mut self, place: Place, entries: &[Entry]) {
        let now = SystemTime::now();
        self.rules.advance(now);
        for entry in entries {
            self.rules.remember(entry);
        }
        for (entry, reason) in entries
            .iter()
            .zip(self.verdicts.judge(&self.rules, place, entries))
        {
            if let Some(rule) = reason.and_then(|reason| reason.rule()) {
                self.tally.record(now, rule, entry.identifier());
            }
        }
        if let Err(failure) = self.tally.save() {
            log::warn!("the filter counts could not be saved: {failure}");
        }
    }

    fn request_restore(&mut self, tab: HomeTab) {
        let candidates = std::mem::take(&mut self.restore_candidates[home_index(tab)]);
        let is_remembered = self
            .preferences
            .current()
            .layout
            .is_reading_position_remembered;
        if is_remembered && let Some(slot) = self.feeds.get_mut(&Surface::Home { tab }) {
            slot.restore =
                first_visible(&self.rules, Place::Feed, slot.store.entries(), &candidates);
        }
    }

    pub fn capture_generation(&self) -> Option<u64> {
        (self.session != Session::SignedOut).then_some(self.session_generation)
    }

    pub fn remember_portraits(&mut self, generation: u64, portraits: Vec<Portrait>) {
        if self.capture_generation() == Some(generation) {
            self.portraits.remember(portraits);
        }
    }

    pub fn receive_capture(&mut self, generation: u64, capture: &Capture) -> Arrival {
        if self.capture_generation() != Some(generation) {
            return Arrival::Ignored;
        }
        self.receive(capture)
    }

    pub fn act(&mut self, action: Action) -> Begun {
        let is_ready = matches!(self.session, Session::SignedIn | Session::Resuming)
            && is_sendable(&action)
            && !self.is_shown(&action);
        if !is_ready {
            return Begun::Ignored;
        }
        let (identifier, kind) = (action.identifier().clone(), action.kind());
        let begun = match &action {
            Action::Reply { text, .. } => {
                let (author, text) = (self.reader(), text.clone());
                self.ledger.reply(action, |token| {
                    draft(token, &identifier, author, text, published_now())
                })
            }
            _ => self.ledger.toggle(action),
        };
        if begun != Begun::Ignored {
            self.mark(&identifier, kind);
        }
        begun
    }

    fn is_shown(&self, action: &Action) -> bool {
        let Some(wish) = Wish::of(action.kind()) else {
            return false;
        };
        self.feeds
            .entries()
            .flat_map(posts_in)
            .find(|post| &post.identifier == action.identifier())
            .is_some_and(|post| wish.is_shown(post))
    }

    fn reader(&self) -> Author {
        let handle = self.viewer.clone().unwrap_or_default();
        self.known_author(&handle)
            .or_else(|| {
                self.feeds
                    .entries()
                    .flat_map(posts_in)
                    .find(|post| post.author.handle.eq_ignore_ascii_case(&handle))
                    .map(|post| post.author.clone())
            })
            .unwrap_or_else(|| Author {
                identifier: AuthorIdentifier(handle.clone()),
                name: handle.clone(),
                handle,
                avatar: None,
                is_verified: false,
                joined_at: None,
            })
    }

    pub fn next_action(&mut self) -> Step {
        if !self.can_send() {
            return Step::Busy;
        }
        self.ledger.step()
    }

    pub fn confirm(&mut self, confirmation: &Confirmation) -> Option<u64> {
        match confirmation {
            Confirmation::Replied { parent, reply } => {
                self.feeds.insert_reply(parent, reply);
                self.settle_reply(parent)
            }
            Confirmation::Succeeded {
                kind: ActionKind::Reply,
                identifier,
            } => self.settle_reply(identifier),
            Confirmation::Succeeded { kind, identifier } => {
                if *kind == ActionKind::Bookmark {
                    self.counters.saved(SystemTime::now());
                }
                let Some(token) = self.ledger.running(*kind, identifier) else {
                    if !self.ledger.pending().contains(identifier) {
                        self.mark(identifier, *kind);
                    }
                    return None;
                };
                self.ledger.succeed(token).then_some(token)
            }
            Confirmation::Failed { kind, identifier } => {
                let token = self.ledger.running(*kind, identifier)?;
                self.abandon(token).then_some(token)
            }
        }
    }

    pub fn abandon(&mut self, token: u64) -> bool {
        if !self.can_send() {
            return self.ledger.requeue(token);
        }
        let Some(failure) = self.ledger.fail(token) else {
            return false;
        };
        if let Failure::Reverted(action) = failure {
            self.mark(action.identifier(), inverse(action.kind()));
        }
        true
    }

    pub fn release(&mut self, token: u64) -> bool {
        self.ledger.release(token)
    }

    fn settle_reply(&mut self, parent: &PostIdentifier) -> Option<u64> {
        let token = self.ledger.running(ActionKind::Reply, parent)?;
        self.ledger.succeed(token);
        self.feeds.each_post(|post| {
            if &post.identifier == parent {
                post.counts.replies = post.counts.replies.saturating_add(1);
            }
        });
        Some(token)
    }

    fn mark(&mut self, identifier: &PostIdentifier, kind: ActionKind) {
        self.feeds.each_post(|post| {
            if &post.identifier == identifier {
                apply(post, kind);
            }
        });
    }

    pub fn give_up_opening(&mut self, surface: &Surface) -> bool {
        let current = self.feeds.current_mut();
        let is_waiting = &current.surface == surface
            && matches!(current.status, FeedStatus::Loading | FeedStatus::Cached);
        if is_waiting {
            current.status = FeedStatus::Ready;
        }
        is_waiting
    }

    pub fn begin_load_more(&mut self) -> Option<u64> {
        if self.connection != Connection::Online {
            return None;
        }
        let current = self.feeds.current_mut();
        if current.status != FeedStatus::Ready || current.surface == Surface::History {
            return None;
        }
        current.status = FeedStatus::LoadingMore;
        self.generation += 1;
        self.pursuits.insert(self.generation);
        Some(self.generation)
    }

    pub fn refresh_generation(&self) -> u64 {
        self.refresh_generation
    }

    pub fn can_refresh(&self, generation: u64, now: Instant) -> bool {
        self.refresh_generation == generation
            && self.can_send()
            && matches!(self.surface(), Surface::Home { .. })
            && self.pursuits.is_empty()
            && self.ledger.is_idle()
            && self.refresh_after.is_none_or(|after| now >= after)
    }

    pub fn finish_pursuit(&mut self, generation: u64, now: Instant) {
        if self.pursuits.remove(&generation) {
            self.refresh_after = Some(now + Duration::from_secs(2));
        }
    }

    pub fn is_loading_more(&self, generation: u64) -> bool {
        self.generation == generation && self.feeds.current().status == FeedStatus::LoadingMore
    }

    pub fn settle(&mut self, generation: u64) -> bool {
        let is_waiting = self.is_loading_more(generation);
        if is_waiting {
            self.feeds.current_mut().status = FeedStatus::Ready;
        }
        is_waiting
    }

    fn home_entries(&self) -> impl Iterator<Item = &[Entry]> {
        DIGEST_TABS.into_iter().filter_map(|tab| {
            self.feeds
                .get(&Surface::Home { tab })
                .map(|slot| slot.store.entries())
        })
    }

    fn missed_since_visit(&self) -> Vec<&PostEntry> {
        self.visit_baseline
            .as_deref()
            .map_or_else(Vec::new, |baseline| {
                digest::missed(self.home_entries(), baseline, &self.rules)
            })
    }

    fn is_digest_enabled(&self) -> bool {
        !self
            .preferences
            .current()
            .disabled_plugins
            .iter()
            .any(|identifier| identifier == DIGEST_PLUGIN)
    }

    fn select_digest(&self) -> Selection {
        let cached = self.feeds.entries().filter_map(|entry| match entry {
            Entry::Post(post) => Some(&post.post),
            _ => None,
        });
        digest::select(
            &self.missed_since_visit(),
            cached,
            &self.preferences.current().digest,
        )
    }

    pub fn open_digest(&mut self) -> Option<u32> {
        if !self.is_digest_enabled() {
            return None;
        }
        let selection = self.select_digest();
        let missed = selection.missed();
        self.digest = Some(selection);
        Some(missed)
    }

    pub fn close_digest(&mut self) {
        self.digest = None;
    }

    pub fn set_digest_rules(&mut self, rules: DigestRules) -> std::io::Result<()> {
        self.preferences
            .set_digest_rules(digest::normalize(rules))?;
        if self.digest.is_some() {
            self.digest = Some(self.select_digest());
        }
        Ok(())
    }

    pub fn mark_digest_seen(&mut self) -> std::io::Result<()> {
        let newest = self
            .home_entries()
            .flatten()
            .filter_map(|entry| match entry {
                Entry::Post(post) => Some(post.post.created_at.as_str()),
                _ => None,
            })
            .max()
            .map(String::from);
        let is_remembered = self
            .preferences
            .current()
            .layout
            .is_reading_position_remembered;
        for tab in DIGEST_TABS {
            self.restore_candidates[home_index(tab)].clear();
            let Some(slot) = self.feeds.get_mut(&Surface::Home { tab }) else {
                continue;
            };
            slot.restore = None;
            let Some(first) = slot
                .store
                .entries()
                .iter()
                .find(|entry| self.rules.reason(entry, Place::Feed).is_none())
                .map(|entry| entry.identifier().clone())
            else {
                continue;
            };
            let top = vec![Position {
                identifier: first.clone(),
                offset: 0,
            }];
            slot.positions.clone_from(&top);
            self.preferences.remember_seen(tab, first);
            if is_remembered {
                self.preferences.remember_positions(tab, top);
            }
        }
        if let Some(newest) = newest {
            self.preferences.remember_caught_up(&newest);
            self.visit_baseline = Some(newest);
        }
        self.digest = None;
        self.preferences.save_positions()
    }

    fn feed(&self, slot: &Slot) -> Feed {
        if slot.surface == Surface::History {
            return Feed {
                status: FeedStatus::Ready,
                entries: self
                    .history
                    .search(&self.history_query)
                    .cloned()
                    .map(Entry::Visit)
                    .collect(),
                filtered: Vec::new(),
            };
        }
        let written = mentions::shown(&slot.surface, slot.store.entries());
        let reasons = self
            .verdicts
            .judge(&self.rules, Place::of(&slot.surface), &written);
        let is_shown_inline = self.preferences.current().filters.is_shown_inline
            && !matches!(slot.surface, Surface::Post { .. });
        let mut entries = Vec::new();
        let mut filtered = Vec::new();
        for (entry, reason) in written.iter().zip(&reasons) {
            match reason {
                Some(reason) => {
                    filtered.push(Filtered {
                        entry: entry.clone(),
                        reason: reason.clone(),
                    });
                    if is_shown_inline {
                        entries.push(entry.clone().hide(reason.clone()));
                    }
                }
                None => entries.push(entry.clone()),
            }
        }
        if let Surface::Post { identifier } = &slot.surface {
            let mut store = slot.store.entries().to_vec();
            for draft in self.ledger.drafts() {
                let Some(parent) = &draft.reply_to else {
                    continue;
                };
                for list in [&mut store, &mut entries] {
                    let below = list
                        .iter()
                        .position(|entry| {
                            matches!(entry, Entry::Post(entry) if &entry.post.identifier == parent)
                        })
                        .map(|position| position + 1);
                    if let Some(below) = below {
                        list.insert(below, Entry::Post(draft.clone()));
                    }
                }
            }
            entries = Outline {
                focal: identifier,
                focal_position: slot.store.focal_position(),
                collapsed: &slot.collapsed,
                is_nested: !self
                    .preferences
                    .current()
                    .disabled_plugins
                    .iter()
                    .any(|plugin| plugin == CONVERSATION_PLUGIN),
            }
            .arrange(&store, entries);
        }
        Feed {
            status: slot.status,
            entries,
            filtered,
        }
    }

    pub fn snapshot(&self) -> Snapshot {
        let current = self.feeds.current();
        let feed = self.feed(current);
        let entries = &feed.entries;
        let seen = match current.surface {
            Surface::Home { tab } => self.preferences.current().reading(tab).seen.as_ref(),
            _ => None,
        };
        let caught_up = self.caught_up(&current.surface, entries);
        let left_off = seen
            .and_then(|seen| {
                let index = entries
                    .iter()
                    .position(|entry| entry.identifier() == seen)?;
                entries[..index]
                    .iter()
                    .any(|entry| matches!(entry, Entry::Post(_)))
                    .then(|| entries[index].identifier().clone())
            })
            .filter(|marker| {
                caught_up
                    .as_ref()
                    .is_none_or(|caught_up| &caught_up.entry != marker)
            });
        let tray = self.tray();
        Snapshot {
            session: self.session,
            connection: self.connection,
            surface: current.surface.clone(),
            header: self.feeds.header().cloned(),
            viewer: self.viewer.clone(),
            feed,
            thread: self.thread(),
            preferences: self.preferences.current().clone(),
            trends: self.trends.clone(),
            trends_updated_at: self.trends_updated_at.and_then(epoch_seconds),
            pending: self.ledger.pending(),
            outgoing: self.ledger.outgoing(self.queued_delivery()).collect(),
            notice: self.ledger.notice().cloned(),
            restore_position: current.restore.clone(),
            left_off,
            caught_up,
            kept: self
                .feeds
                .kept()
                .filter_map(|slot| {
                    Some(KeptFeed {
                        surface: slot.surface.clone(),
                        feed: self.feed(slot),
                        title: self
                            .feeds
                            .header_of(slot)
                            .map(|header| header.name().to_owned()),
                        updated_at: epoch_seconds(slot.updated_at?)?,
                    })
                })
                .collect(),
            missed: tray
                .missed
                .filter(|_| matches!(current.surface, Surface::Home { .. })),
            digest: self
                .digest
                .as_ref()
                .filter(|_| self.is_digest_enabled())
                .map(|selection| selection.materialize(self.home_entries().flatten(), &self.rules)),
            saved_at: current.updated_at.and_then(epoch_seconds),
            saved_posts: self.saved_posts(),
            unread_notifications: self.unread_notifications,
            filtered_this_week: self.tally.week(SystemTime::now()),
            translations: self.translations.published(),
            accounts: self.accounts.clone(),
            tray,
        }
    }

    fn saved_posts(&self) -> Option<u32> {
        let slot = self.feeds.get(&Surface::Bookmarks)?;
        if !slot.store.is_whole() {
            return None;
        }
        let saved = slot
            .store
            .entries()
            .iter()
            .filter(|entry| matches!(entry, Entry::Post(entry) if entry.post.is_bookmarked))
            .count();
        Some(u32::try_from(saved).unwrap_or(u32::MAX))
    }

    pub fn tray(&self) -> Tray {
        Tray {
            notifications: tray::notifications(self.notified(), &self.rules),
            new_posts: self.new_posts(),
            missed: self
                .is_digest_enabled()
                .then(|| self.missed_since_visit().len())
                .filter(|count| *count >= digest::OFFER_THRESHOLD)
                .map(|count| u32::try_from(count).unwrap_or(u32::MAX)),
            paused_until: self.pause.until(SystemTime::now()).and_then(epoch_seconds),
        }
    }

    pub fn home_surface(&self) -> Surface {
        self.feeds
            .home()
            .map_or_else(Surface::default, |slot| slot.surface.clone())
    }

    fn notified(&self) -> &[Entry] {
        self.feeds
            .get(&Surface::notifications(NotificationsTab::All))
            .map_or(&[][..], |slot| slot.store.entries())
    }

    fn new_posts(&self) -> u32 {
        let Some(slot) = self.feeds.home() else {
            return 0;
        };
        let Surface::Home { tab } = slot.surface else {
            return 0;
        };
        let seen = self.preferences.current().reading(tab).seen.clone();
        tray::new_posts(slot.store.entries(), seen.as_ref(), &self.rules)
    }

    fn caught_up(&self, surface: &Surface, entries: &[Entry]) -> Option<CaughtUp> {
        let Surface::Home { tab } = surface else {
            return None;
        };
        let since = self.visit_baseline.as_deref()?;
        let boundary = entries.iter().position(|entry| match entry {
            Entry::Post(entry) => entry.post.created_at.as_str() <= since,
            _ => false,
        })?;
        if !entries[..boundary]
            .iter()
            .any(|entry| matches!(entry, Entry::Post(_)))
        {
            return None;
        }
        let now = SystemTime::now();
        let mut counters = self.counters.today(now);
        counters.filtered = self.tally.today(now);
        Some(CaughtUp {
            tab: *tab,
            entry: entries[boundary].identifier().clone(),
            since: String::from(since),
            counters,
        })
    }

    fn queued_delivery(&self) -> Delivery {
        if self.can_send() {
            Delivery::Sending
        } else {
            Delivery::Waiting
        }
    }

    pub fn acknowledge_restore(&mut self, surface: &Surface) {
        if let Surface::Home { tab } = surface {
            self.restore_candidates[home_index(*tab)].clear();
        }
        if let Some(slot) = self.feeds.get_mut(surface) {
            slot.restore = None;
        }
    }

    pub fn remember_position(
        &mut self,
        surface: &Surface,
        mut positions: Vec<Position>,
    ) -> Option<bool> {
        let now = SystemTime::now();
        self.counters.active(now);
        if let Some(slot) = self.feeds.get(surface) {
            let shown: HashSet<&EntryIdentifier> = positions
                .iter()
                .map(|position| &position.identifier)
                .collect();
            let read: Vec<EntryIdentifier> = slot
                .store
                .entries()
                .iter()
                .filter(|entry| {
                    matches!(entry, Entry::Post(_)) && shown.contains(entry.identifier())
                })
                .map(|entry| entry.identifier().clone())
                .collect();
            self.counters.saw(now, read);
        }
        let slot = self.feeds.get_mut(surface)?;
        let anchor = positions.first()?.identifier.clone();
        let rank = slot.store.rank(&anchor)?;
        positions.truncate(RESTORE_CANDIDATES);
        slot.positions.clone_from(&positions);
        let Surface::Home { tab } = surface else {
            return None;
        };
        let is_seen_changed = self
            .preferences
            .current()
            .reading(*tab)
            .seen
            .as_ref()
            .and_then(|seen| slot.store.rank(seen))
            .is_none_or(|seen| rank < seen);
        if is_seen_changed {
            let created_at = slot.store.entries().iter().find_map(|entry| match entry {
                Entry::Post(post) if post.identifier == anchor => {
                    Some(post.post.created_at.clone())
                }
                _ => None,
            });
            self.preferences.remember_seen(*tab, anchor);
            if let Some(created_at) = created_at {
                self.preferences.remember_caught_up(&created_at);
            }
        }
        let is_remembered = self
            .preferences
            .current()
            .layout
            .is_reading_position_remembered;
        if is_remembered {
            self.preferences.remember_positions(*tab, positions);
        }
        (is_seen_changed || is_remembered).then_some(is_seen_changed)
    }

    pub fn save_reading(&mut self) -> std::io::Result<()> {
        let counters = self.counters.save();
        self.preferences.save_positions()?;
        counters
    }

    fn thread(&self) -> Option<Vec<basalt_model::Post>> {
        let Surface::Post { identifier } = self.surface() else {
            return None;
        };
        self.cached_thread(identifier)
    }

    pub fn cached_thread(&self, identifier: &PostIdentifier) -> Option<Vec<basalt_model::Post>> {
        let surface = Surface::Post {
            identifier: identifier.clone(),
        };
        let entries = self.feeds.get(&surface)?.store.entries();
        let reasons = self
            .verdicts
            .judge(&self.rules, Place::Conversation, entries);
        let shown = || {
            entries
                .iter()
                .zip(&reasons)
                .filter(|(_, reason)| reason.is_none())
                .map(|(entry, _)| entry)
        };
        let focal = shown().find_map(|entry| match entry {
            Entry::Post(post) if &post.post.identifier == identifier => Some(post),
            _ => None,
        })?;
        let author = &focal.post.author.identifier;
        let mut posts = HashMap::new();
        let mut replies: HashMap<_, Vec<_>> = HashMap::new();
        for entry in shown() {
            if let Entry::Post(post) = entry {
                posts.entry(&post.post.identifier).or_insert(post);
                if &post.post.author.identifier == author
                    && let Some(parent) = &post.reply_to
                {
                    replies.entry(parent).or_default().push(post);
                }
            }
        }
        let mut seen = HashSet::from([focal.post.identifier.clone()]);
        let mut ancestors = Vec::new();
        let mut current = focal;
        while let Some(parent) = &current.reply_to {
            let Some(next) = posts.get(parent).copied() else {
                break;
            };
            if &next.post.author.identifier != author || !seen.insert(next.post.identifier.clone())
            {
                break;
            }
            ancestors.push(next.post.clone());
            current = next;
        }
        ancestors.reverse();
        ancestors.push(focal.post.clone());
        fn continuation<'a>(
            parent: &PostIdentifier,
            replies: &HashMap<&PostIdentifier, Vec<&'a basalt_model::PostEntry>>,
            seen: &mut HashSet<PostIdentifier>,
        ) -> Vec<&'a basalt_model::PostEntry> {
            let mut best: Vec<&basalt_model::PostEntry> = Vec::new();
            for reply in replies.get(parent).into_iter().flatten() {
                if !seen.insert(reply.post.identifier.clone()) {
                    continue;
                }
                let mut chain = vec![*reply];
                chain.extend(continuation(&reply.post.identifier, replies, seen));
                seen.remove(&reply.post.identifier);
                if chain.len() > best.len()
                    || (chain.len() == best.len()
                        && chain[0].post.created_at < best[0].post.created_at)
                {
                    best = chain;
                }
            }
            best
        }
        ancestors.extend(
            continuation(&focal.post.identifier, &replies, &mut seen)
                .into_iter()
                .map(|post| post.post.clone()),
        );
        (ancestors.len() >= 2).then_some(ancestors)
    }

    pub fn portrait(&self, handle: &str) -> Option<Portrait> {
        self.portraits.find(&self.feeds, handle)
    }

    pub fn find(&self, query: &str) -> Found {
        let slot = self.feeds.current();
        let entries = slot.store.entries();
        let reasons = self
            .verdicts
            .judge(&self.rules, Place::of(&slot.surface), entries);
        let shown = entries
            .iter()
            .zip(&reasons)
            .filter_map(|(entry, reason)| reason.is_none().then_some(entry));
        find::find(shown, query)
    }

    pub fn people(
        &self,
        prefix: &str,
        limit: usize,
        address: impl Fn(&str) -> String,
    ) -> Vec<Person> {
        let sighted = self
            .feeds
            .profiles()
            .map(people::of_profile)
            .chain(self.portraits.known().map(people::of_portrait))
            .chain(self.feeds.entries().flat_map(people::in_entry));
        people::people(sighted, prefix, limit, address)
    }

    pub fn permalink(&self, post: &PostIdentifier) -> Option<String> {
        self.feeds
            .entries()
            .filter_map(|entry| match entry {
                Entry::Post(entry) => Some(entry),
                _ => None,
            })
            .flat_map(|entry| iter::once(&entry.post).chain(entry.post.quote.as_deref()))
            .find(|candidate| &candidate.identifier == post)
            .map(|found| found.permalink.clone())
    }

    pub fn export(
        &self,
        identifiers: &[PostIdentifier],
        format: crate::ExportFormat,
    ) -> Result<String, crate::EngineError> {
        let posts: Result<Vec<_>, _> = identifiers
            .iter()
            .map(|identifier| {
                self.feeds
                    .entries()
                    .filter_map(|entry| match entry {
                        Entry::Post(entry) => Some(&entry.post),
                        _ => None,
                    })
                    .flat_map(|post| iter::once(post).chain(post.quote.as_deref()))
                    .find(|post| &post.identifier == identifier)
                    .ok_or(crate::EngineError::PostUnavailable)
            })
            .collect();
        Ok(crate::export::render(&posts?, format)?)
    }

    pub fn export_thread(&self) -> Result<String, crate::EngineError> {
        let posts = self.thread().ok_or(crate::EngineError::PostUnavailable)?;
        let posts = posts.iter().collect::<Vec<_>>();
        Ok(crate::export::render(
            &posts,
            crate::ExportFormat::Markdown,
        )?)
    }

    pub fn cached_feed(&self, surface: &Surface) -> Option<Vec<basalt_model::Post>> {
        self.cached_posts(surface)
            .map(|posts| posts.into_iter().cloned().collect())
    }

    pub fn cached_feed_metadata(&self, surface: &Surface) -> Option<crate::FeedMetadata> {
        let updated_at = self.feeds.get(surface)?.updated_at?;
        let count = self.cached_posts(surface)?.len();
        Some(crate::FeedMetadata {
            count,
            updated_at: epoch_seconds(updated_at)?,
        })
    }

    fn cached_posts(&self, surface: &Surface) -> Option<Vec<&basalt_model::Post>> {
        let slot = self.feeds.get(surface)?;
        slot.updated_at?;
        let posts = slot
            .store
            .entries()
            .iter()
            .filter_map(|entry| self.visible_post(entry))
            .collect::<Vec<_>>();
        Some(posts)
    }

    fn visible_post<'a>(&self, entry: &'a Entry) -> Option<&'a basalt_model::Post> {
        if self.rules.reason(entry, Place::Feed).is_some() {
            return None;
        }
        match entry {
            Entry::Post(entry) => Some(&entry.post),
            Entry::Notification(entry) => {
                let post = entry.notification.post.as_ref()?;
                let candidate = Entry::Post(basalt_model::PostEntry {
                    reply_to: None,
                    identifier: entry.identifier.clone(),
                    post: post.clone(),
                    reposted_by: None,
                    is_promoted: false,
                    is_pinned: false,
                    line: None,
                });
                self.rules
                    .reason(&candidate, Place::Feed)
                    .is_none()
                    .then_some(post)
            }
            _ => None,
        }
    }

    pub fn cached_post(&self, identifier: &PostIdentifier) -> Option<basalt_model::CachedPost> {
        let post = self
            .feeds
            .entries()
            .filter_map(|entry| self.visible_post(entry).map(|post| (entry, post)))
            .flat_map(|(entry, post)| {
                let quote = post.quote.as_deref().filter(|quote| {
                    let candidate = Entry::Post(basalt_model::PostEntry {
                        reply_to: None,
                        identifier: entry.identifier().clone(),
                        post: (*quote).clone(),
                        reposted_by: None,
                        is_promoted: false,
                        is_pinned: false,
                        line: None,
                    });
                    self.rules.reason(&candidate, Place::Feed).is_none()
                });
                iter::once(post).chain(quote)
            })
            .find(|post| &post.identifier == identifier);
        let post = post?;
        let surface = Surface::Post {
            identifier: identifier.clone(),
        };
        if self
            .feeds
            .get(&surface)
            .is_some_and(|slot| slot.has_conversation)
            && let Some(mut conversation) = self.cached_posts(&surface)
        {
            if !conversation
                .iter()
                .any(|candidate| &candidate.identifier == identifier)
            {
                let slot = self.feeds.get(&surface).expect("cached conversation");
                let position = slot.store.focal_position().unwrap_or(0);
                let visible_ancestors = slot
                    .store
                    .entries()
                    .iter()
                    .take(position)
                    .filter(|entry| self.visible_post(entry).is_some())
                    .count();
                conversation.insert(visible_ancestors, post);
            }
            return Some(basalt_model::CachedPost::Conversation(
                conversation.into_iter().cloned().collect(),
            ));
        }
        Some(basalt_model::CachedPost::Post(Box::new(post.clone())))
    }

    pub fn post(&self, identifier: &PostIdentifier) -> Option<basalt_model::Post> {
        match self.cached_post(identifier)? {
            basalt_model::CachedPost::Post(post) => Some(*post),
            basalt_model::CachedPost::Conversation(posts) => posts
                .into_iter()
                .find(|post| &post.identifier == identifier),
        }
    }

    pub fn translate(&mut self, post: PostIdentifier) -> bool {
        if self.translations.is_turned(&post) {
            self.translations.turn(&post);
            return false;
        }
        let reading = self.preferences.current().assistant.language.clone();
        let Some(source) = self
            .post(&post)
            .filter(|found| found.needs_translation(&reading))
            .and_then(|found| found.language)
        else {
            return false;
        };
        self.translations.begin(post, Some(source))
    }

    pub fn finish_translation(&mut self, post: &PostIdentifier, text: String) {
        self.translations.finish(post, text);
    }

    pub fn fail_translation(&mut self, post: &PostIdentifier) {
        self.translations.fail(post);
    }

    pub fn parent(&self, identifier: &PostIdentifier) -> Option<basalt_model::Post> {
        let parent = self.feeds.entries().find_map(|entry| match entry {
            Entry::Post(entry) if &entry.post.identifier == identifier => entry.reply_to.clone(),
            _ => None,
        })?;
        self.post(&parent)
    }

    pub fn missed(&self, tab: HomeTab) -> Vec<basalt_model::Post> {
        let seen = self.preferences.current().reading(tab).seen.as_ref();
        let slot = self.feeds.get(&Surface::Home { tab });
        let (Some(seen), Some(slot)) = (seen, slot) else {
            return Vec::new();
        };
        let entries = slot.store.entries();
        let Some(index) = entries.iter().position(|entry| entry.identifier() == seen) else {
            return Vec::new();
        };
        entries[..index]
            .iter()
            .filter_map(|entry| self.visible_post(entry))
            .cloned()
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use std::cell::{Cell, RefCell};

    use super::*;
    use crate::refresh::{self, Refresh};
    use crate::session::{ABANDONED, STEADY};
    use basalt_model::{
        Author, AuthorIdentifier, Counts, Cursor, Delivery, Entry, EntryIdentifier, Fragment,
        Header, HomeTab, Outgoing, Page, Post, PostEntry, Profile, ProfileTab, TranslationPhase,
    };

    fn state() -> (tempfile::TempDir, State) {
        let folder = tempfile::tempdir().unwrap();
        let state = State::new(Storage::single(folder.path().to_path_buf()));
        (folder, state)
    }

    fn profile(handle: &str, tab: ProfileTab) -> Surface {
        Surface::Profile {
            handle: String::from(handle),
            tab,
        }
    }

    fn profile_header(identifier: &str, handle: &str) -> Header {
        Header::Profile(Profile {
            identifier: AuthorIdentifier(String::from(identifier)),
            name: String::from(handle),
            permalink: String::new(),
            handle: String::from(handle),
            avatar: None,
            banner: None,
            bio: vec![],
            location: None,
            website: None,
            joined_at: None,
            followers: 0,
            following: 0,
            posts: 0,
            media_posts: 0,
            is_verified: false,
            is_protected: false,
            is_followed_by_reader: None,
            is_following_reader: None,
        })
    }

    fn entry(identifier: &str) -> Entry {
        Entry::Post(PostEntry {
            reply_to: None,
            identifier: EntryIdentifier(identifier.to_string()),
            post: Post {
                identifier: PostIdentifier(identifier.to_string()),
                author: Author {
                    identifier: AuthorIdentifier(String::from("author")),
                    name: String::from("Author"),
                    handle: String::from("author"),
                    avatar: None,
                    is_verified: false,
                    joined_at: None,
                },
                created_at: String::new(),
                text: vec![Fragment::Text {
                    text: String::new(),
                }],
                media: vec![],
                preview: None,
                counts: Counts::default(),
                quote: None,
                is_quote_unavailable: false,
                poll: None,
                language: None,
                is_sensitive: false,
                permalink: String::new(),
                is_liked: false,
                is_reposted: false,
                is_bookmarked: false,
            },
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }

    fn page(identifiers: &[&str], requested: Option<&str>) -> Capture {
        captured(Surface::default(), identifiers, requested)
    }

    fn captured(surface: Surface, identifiers: &[&str], requested: Option<&str>) -> Capture {
        Capture {
            surface,
            header: None,
            profile_identifier: None,
            page: Page {
                focal_position: None,
                entries: identifiers.iter().map(|value| entry(value)).collect(),
                is_placeholder: false,
                requested: requested.map(|value| Cursor(value.to_string())),
                top: Some(Cursor(format!("top-after-{}", identifiers.join("-")))),
                bottom: Some(Cursor(format!("bottom-after-{}", identifiers.join("-")))),
            },
            trends: Vec::new(),
        }
    }

    fn written(identifier: &str, text: &str) -> Entry {
        let mut written = entry(identifier);
        if let Entry::Post(ref mut post) = written {
            post.post.text = vec![Fragment::Text {
                text: String::from(text),
            }];
        }
        written
    }

    fn mention(identifier: &str, handle: &str) -> Entry {
        let mut written = entry(identifier);
        if let Entry::Post(ref mut post) = written {
            post.post.author.handle = String::from(handle);
        }
        written
    }

    fn mentions_from(handle: &str) -> Surface {
        Surface::Notifications {
            tab: NotificationsTab::Mentions,
            mentions: basalt_model::MentionsFilter::Author {
                handle: String::from(handle),
            },
        }
    }

    fn mentions_received(state: &mut State) {
        let mut capture = captured(
            Surface::notifications(NotificationsTab::Mentions),
            &["first", "second", "third"],
            None,
        );
        capture.page.entries = vec![
            mention("first", "kit"),
            mention("second", "zoe"),
            mention("third", "kit"),
        ];
        state.receive(&capture);
    }

    #[test]
    fn the_mentions_of_one_person_are_the_only_ones_the_reader_is_shown() {
        let mut state = ready();
        mentions_received(&mut state);
        state.open(mentions_from("kit"));
        assert_eq!(shown(&state), ["first", "third"]);
        assert_eq!(state.snapshot().surface, mentions_from("kit"));
    }

    #[test]
    fn mentions_that_arrive_later_are_narrowed_to_the_same_person() {
        let mut state = ready();
        mentions_received(&mut state);
        state.open(mentions_from("kit"));
        let mut more = captured(
            Surface::notifications(NotificationsTab::Mentions),
            &["fourth", "fifth"],
            Some("bottom-after-first-second-third"),
        );
        more.page.entries = vec![mention("fourth", "zoe"), mention("fifth", "kit")];
        state.receive(&more);
        assert_eq!(shown(&state), ["first", "third", "fifth"]);
    }

    #[test]
    fn leaving_the_mentions_of_one_person_shows_all_of_them_again() {
        let mut state = ready();
        mentions_received(&mut state);
        state.open(mentions_from("kit"));
        state.open(Surface::default());
        state.open(Surface::notifications(NotificationsTab::Mentions));
        assert_eq!(shown(&state), ["first", "second", "third"]);
    }

    #[test]
    fn the_other_notifications_tab_is_never_narrowed_to_a_person() {
        let mut state = ready();
        state.open(Surface::Notifications {
            tab: NotificationsTab::All,
            mentions: basalt_model::MentionsFilter::Author {
                handle: String::from("kit"),
            },
        });
        assert_eq!(
            state.snapshot().surface,
            Surface::notifications(NotificationsTab::All)
        );
    }

    #[test]
    fn find_counts_and_matches_only_the_posts_the_reader_can_see() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        let mut capture = page(&["1", "2"], None);
        capture.page.entries = vec![
            written("1", "a cold start"),
            written("2", "another cold start"),
        ];
        state.receive(&capture);
        let found = state.find("cold");
        assert_eq!(found.loaded, 2);
        assert_eq!(found.matches.len(), 2);
        state.set_hidden(String::from("1"), true).expect("hidden");
        let found = state.find("cold");
        assert_eq!(found.loaded, 1);
        assert_eq!(found.matches[0].entry, EntryIdentifier(String::from("2")));
    }

    #[test]
    fn the_people_of_the_palette_are_the_ones_the_engine_has_already_seen() {
        let (_folder, mut state) = state();
        state.receive(&page(&["1"], None));
        let found = state.people("auth", 5, |handle| handle.to_string());
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].handle, "author");
        assert!(
            state
                .people("nobody", 5, |handle| handle.to_string())
                .is_empty()
        );
    }

    fn following() -> Surface {
        Surface::Home {
            tab: HomeTab::Following,
        }
    }

    fn identifiers(state: &State) -> Vec<String> {
        state
            .snapshot()
            .feed
            .entries
            .into_iter()
            .map(|entry| entry.identifier().0.clone())
            .collect()
    }

    fn ready() -> State {
        let (_folder, mut state) = state();
        for _ in 0..STEADY {
            state.observe(Location::Timeline);
        }
        state.receive(&page(&["1"], None));
        state
    }

    fn at(identifier: &str, offset: i32) -> Position {
        Position {
            identifier: EntryIdentifier(identifier.into()),
            offset,
        }
    }

    fn saved(preferences: &str) -> (tempfile::TempDir, State) {
        let folder = tempfile::tempdir().unwrap();
        std::fs::write(folder.path().join("preferences.json"), preferences).unwrap();
        let state = State::new(Storage::single(folder.path().to_path_buf()));
        (folder, state)
    }

    #[test]
    fn a_repost_row_is_remembered_by_its_own_entry_identifier() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        let mut capture = page(&["original"], None);
        let mut repost = entry("original");
        if let Entry::Post(post) = &mut repost {
            post.identifier = EntryIdentifier("repost-row".into());
        }
        capture.page.entries.push(repost);
        state.receive(&capture);
        state.remember_position(&Surface::default(), vec![at("repost-row", 12)]);
        state.preferences.save_positions().unwrap();
        let mut reopened = State::new(Storage::single(folder.path().to_path_buf()));
        reopened.receive(&capture);
        assert_eq!(
            reopened.snapshot().restore_position,
            Some(at("repost-row", 12))
        );
    }

    #[test]
    fn a_missing_saved_row_falls_back_to_the_next_saved_row_present() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[
                {"identifier":"gone","offset":5},
                {"identifier":"second","offset":-80},
                {"identifier":"third","offset":-200}]}}"#,
        );
        state.receive(&page(&["first", "second", "third"], None));
        assert_eq!(state.snapshot().restore_position, Some(at("second", -80)));
    }

    #[test]
    fn a_hidden_saved_row_falls_back_to_the_next_visible_saved_row() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","hiddenPosts":["second"],"forYouReading":{"positions":[
                {"identifier":"second","offset":5},
                {"identifier":"third","offset":-80}]}}"#,
        );
        state.receive(&page(&["first", "second", "third"], None));
        assert_eq!(state.snapshot().restore_position, Some(at("third", -80)));
    }

    #[test]
    fn no_saved_row_present_gives_up_without_a_later_restore() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[
                {"identifier":"gone","offset":5},
                {"identifier":"older","offset":-80}]}}"#,
        );
        state.receive(&page(&["first"], None));
        assert!(state.snapshot().restore_position.is_none());
        state.receive(&page(&["older"], Some("bottom-after-first")));
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn only_the_first_three_reported_rows_are_saved() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        state.receive(&page(&["first", "second", "third", "fourth"], None));
        state.remember_position(
            &Surface::default(),
            vec![
                at("first", 10),
                at("second", -90),
                at("third", -190),
                at("fourth", -290),
            ],
        );
        assert_eq!(
            state.preferences.current().for_you_reading.positions,
            [at("first", 10), at("second", -90), at("third", -190)]
        );
    }

    #[test]
    fn a_later_first_page_keeps_a_pending_restore_on_the_row_it_still_shows() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":1}]}}"#,
        );
        state.receive(&page(&["first", "second"], None));
        assert!(state.snapshot().restore_position.is_some());
        state.receive(&page(&["newer"], None));
        assert_eq!(identifiers(&state), ["newer", "first", "second"]);
        assert_eq!(state.snapshot().restore_position, Some(at("second", 1)));
    }

    #[test]
    fn a_scroll_before_the_restore_lands_cancels_it_for_later_pages() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":1}]}}"#,
        );
        state.receive(&page(&["first", "second"], None));
        assert!(state.snapshot().restore_position.is_some());
        state.acknowledge_restore(&Surface::default());
        state.receive(&page(&["older"], Some("bottom-after-first-second")));
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn replacing_the_other_tab_keeps_a_pending_restore() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":1}]}}"#,
        );
        state.receive(&page(&["first", "second"], None));
        state.receive(&captured(following(), &["other"], None));
        assert_eq!(state.snapshot().restore_position, Some(at("second", 1)));
    }

    #[test]
    fn hiding_a_restore_target_cancels_the_request_permanently() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":1}]}}"#,
        );
        state.receive(&page(&["first", "second"], None));
        assert!(state.snapshot().restore_position.is_some());
        state.set_hidden("second".into(), true).unwrap();
        assert!(state.snapshot().restore_position.is_none());
        state.set_hidden("second".into(), false).unwrap();
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn acknowledging_a_scroll_before_the_first_page_cancels_the_restore() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":1}]}}"#,
        );
        state.acknowledge_restore(&Surface::default());
        state.receive(&page(&["first", "second"], None));
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn a_saved_position_is_requested_only_when_the_first_page_contains_the_post() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":23}]}}"#,
        );
        assert!(state.snapshot().restore_position.is_none());
        state.receive(&page(&["first", "second"], None));
        assert_eq!(state.snapshot().restore_position, Some(at("second", 23)));
        state.acknowledge_restore(&Surface::default());
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn each_home_tab_restores_its_own_saved_position() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark",
                "forYouReading":{"positions":[{"identifier":"first","offset":1}]},
                "followingReading":{"positions":[{"identifier":"second","offset":2}]}}"#,
        );
        state.receive(&page(&["first"], None));
        state.receive(&captured(following(), &["second"], None));
        assert_eq!(state.snapshot().restore_position, Some(at("first", 1)));
        state.open(following());
        assert_eq!(state.snapshot().restore_position, Some(at("second", 2)));
    }

    #[test]
    fn disabling_position_restoration_still_records_the_newest_seen_post() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","layout":{"isReadingPositionRemembered":false},
                "forYouReading":{"positions":[{"identifier":"first","offset":1}]}}"#,
        );
        state.receive(&page(&["first"], None));
        assert!(state.snapshot().restore_position.is_none());
        assert_eq!(
            state.remember_position(&Surface::default(), vec![at("first", 5)]),
            Some(true)
        );
        assert_eq!(
            state.preferences.current().for_you_reading.positions,
            [at("first", 1)]
        );
    }

    #[test]
    fn disabling_restoration_cancels_a_pending_restore_request() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"first","offset":1}]}}"#,
        );
        state.receive(&page(&["first"], None));
        assert!(state.snapshot().restore_position.is_some());
        state
            .set_layout(basalt_model::Layout {
                is_reading_position_remembered: false,
                ..basalt_model::Layout::default()
            })
            .unwrap();
        state.set_layout(basalt_model::Layout::default()).unwrap();
        assert!(state.snapshot().restore_position.is_none());
    }

    fn opened_post(identifier: &str) -> Surface {
        Surface::Post {
            identifier: PostIdentifier(identifier.into()),
        }
    }

    #[test]
    fn returning_to_a_surface_restores_the_row_the_reader_left() {
        let mut state = ready();
        state.open(Surface::Bookmarks);
        state.receive(&captured(
            Surface::Bookmarks,
            &["first", "second", "third"],
            None,
        ));
        assert!(state.snapshot().restore_position.is_none());
        state.remember_position(
            &Surface::Bookmarks,
            vec![at("second", -40), at("third", 120)],
        );
        state.open(opened_post("second"));
        state.open(Surface::Bookmarks);
        assert_eq!(state.snapshot().restore_position, Some(at("second", -40)));
        state.acknowledge_restore(&Surface::Bookmarks);
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn reopening_the_surface_already_shown_requests_no_restore() {
        let mut state = ready();
        state.remember_position(&Surface::default(), vec![at("1", -40)]);
        state.open(Surface::default());
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn the_live_page_after_returning_home_keeps_the_restore_request() {
        let mut state = ready();
        state.remember_position(&Surface::default(), vec![at("1", 0)]);
        state.open(opened_post("1"));
        state.open(Surface::default());
        assert_eq!(state.snapshot().restore_position, Some(at("1", 0)));
        state.receive(&page(&["newer", "1"], Some("top-after-1")));
        assert_eq!(identifiers(&state), ["newer", "1"]);
        assert_eq!(state.snapshot().restore_position, Some(at("1", 0)));
    }

    #[test]
    fn returning_home_restores_the_place_even_when_saving_positions_is_off() {
        let (_folder, mut state) =
            saved(r#"{"theme":"dark","layout":{"isReadingPositionRemembered":false}}"#);
        state.receive(&page(&["first", "second"], None));
        state.remember_position(&Surface::default(), vec![at("second", 12)]);
        assert!(
            state
                .preferences
                .current()
                .for_you_reading
                .positions
                .is_empty()
        );
        state.open(opened_post("second"));
        state.open(Surface::default());
        assert_eq!(state.snapshot().restore_position, Some(at("second", 12)));
    }

    #[test]
    fn a_return_skips_a_row_hidden_while_the_reader_was_away() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        state.open(Surface::Bookmarks);
        state.receive(&captured(
            Surface::Bookmarks,
            &["first", "second", "third"],
            None,
        ));
        state.remember_position(
            &Surface::Bookmarks,
            vec![at("second", -40), at("third", 120)],
        );
        state.open(opened_post("first"));
        state.set_hidden("second".into(), true).unwrap();
        state.open(Surface::Bookmarks);
        assert_eq!(state.snapshot().restore_position, Some(at("third", 120)));
    }

    #[test]
    fn each_surface_returns_to_its_own_place() {
        let mut state = ready();
        state.remember_position(&Surface::default(), vec![at("1", 7)]);
        state.open(Surface::Bookmarks);
        state.receive(&captured(Surface::Bookmarks, &["saved"], None));
        state.remember_position(&Surface::Bookmarks, vec![at("saved", 30)]);
        state.open(Surface::default());
        assert_eq!(state.snapshot().restore_position, Some(at("1", 7)));
        state.open(Surface::Bookmarks);
        assert_eq!(state.snapshot().restore_position, Some(at("saved", 30)));
    }

    fn bookmarks_left_at_second(state: &mut State) {
        state.open(Surface::Bookmarks);
        state.receive(&captured(
            Surface::Bookmarks,
            &["first", "second", "third"],
            None,
        ));
        state.remember_position(&Surface::Bookmarks, vec![at("second", -40)]);
    }

    #[test]
    fn moving_between_surfaces_shown_side_by_side_requests_no_restore() {
        let mut state = ready();
        state.keep(vec![Surface::default(), Surface::Bookmarks]);
        bookmarks_left_at_second(&mut state);
        state.open(Surface::default());
        state.open(Surface::Bookmarks);
        assert!(state.snapshot().restore_position.is_none());
    }

    #[test]
    fn a_column_returns_to_its_place_after_a_screen_covered_every_column() {
        let mut state = ready();
        let columns = vec![Surface::default(), Surface::Bookmarks];
        state.keep(columns.clone());
        bookmarks_left_at_second(&mut state);
        state.keep(Vec::new());
        state.open(opened_post("second"));
        state.keep(columns);
        state.open(Surface::Bookmarks);
        assert_eq!(state.snapshot().restore_position, Some(at("second", -40)));
    }

    #[test]
    fn the_posts_above_the_newest_seen_post_are_what_the_reader_missed() {
        let (_folder, mut state) = saved(r#"{"theme":"dark","forYouReading":{"seen":"seen"}}"#);
        state.receive(&page(&["newest", "newer", "seen", "older"], None));
        let missed = state.missed(HomeTab::ForYou);
        let identifiers: Vec<&str> = missed
            .iter()
            .map(|post| post.identifier.0.as_str())
            .collect();
        assert_eq!(identifiers, ["newest", "newer"]);
        assert!(state.missed(HomeTab::Following).is_empty());
    }

    #[test]
    fn nothing_is_missed_without_a_seen_post_in_the_feed() {
        let (_folder, mut state) = saved(r#"{"theme":"dark","forYouReading":{"seen":"gone"}}"#);
        state.receive(&page(&["newest", "older"], None));
        assert!(state.missed(HomeTab::ForYou).is_empty());
    }

    #[test]
    fn a_reply_knows_the_post_it_answers() {
        let (_folder, mut state) = state();
        let surface = Surface::Post {
            identifier: PostIdentifier("reply".into()),
        };
        let mut capture = captured(surface, &["question", "reply"], None);
        if let Entry::Post(post) = &mut capture.page.entries[1] {
            post.reply_to = Some(PostIdentifier("question".into()));
        }
        state.receive(&capture);
        let parent = state.parent(&PostIdentifier("reply".into())).unwrap();
        assert_eq!(parent.identifier.0, "question");
        assert!(state.parent(&PostIdentifier("question".into())).is_none());
    }

    #[test]
    fn unseen_posts_above_the_newest_seen_post_show_the_marker() {
        let (_folder, mut state) = saved(r#"{"theme":"dark","forYouReading":{"seen":"seen"}}"#);
        state.receive(&page(&["new", "seen", "older"], None));
        assert_eq!(state.snapshot().left_off.unwrap().0, "seen");
    }

    #[test]
    fn seeing_older_posts_does_not_move_the_newest_seen_marker_backwards() {
        let (_folder, mut state) = state();
        state.receive(&page(&["new", "seen", "older"], None));
        for identifier in ["seen", "older"] {
            state.remember_position(&Surface::default(), vec![at(identifier, 0)]);
        }
        assert_eq!(state.snapshot().left_off.unwrap().0, "seen");
        state.remember_position(&Surface::default(), vec![at("new", 0)]);
        assert!(state.snapshot().left_off.is_none());
    }

    #[test]
    fn a_position_report_does_not_run_the_filter() {
        let (_folder, mut state) = state();
        state.receive(&page(&["new", "seen", "older"], None));
        let before = state.rules.applications();
        state.remember_position(&Surface::default(), vec![at("seen", 0), at("older", -90)]);
        state.remember_position(&Surface::default(), vec![at("older", 0)]);
        state.remember_position(&Surface::default(), vec![at("new", 0)]);
        assert_eq!(state.rules.applications(), before);
        assert_eq!(
            state.preferences.current().for_you_reading.seen,
            Some(EntryIdentifier("new".into()))
        );
    }

    fn promoted_page(identifiers: &[&str]) -> Capture {
        let mut capture = page(identifiers, None);
        for entry in &mut capture.page.entries {
            if let Entry::Post(post) = entry {
                post.is_promoted = true;
            }
        }
        capture
    }

    #[test]
    fn a_promoted_post_is_counted_once_under_its_rule_for_the_week() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        state.receive(&promoted_page(&["first", "second"]));
        state.receive(&promoted_page(&["first", "second"]));
        let week = state.snapshot().filtered_this_week;
        assert_eq!(week.total, 2);
        assert_eq!(week.count(basalt_model::FilterRule::Ads), 2);
    }

    #[test]
    fn switching_a_rule_off_brings_its_posts_back_and_keeps_the_count() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        state.receive(&promoted_page(&["first"]));
        assert!(state.snapshot().feed.entries.is_empty());
        state
            .set_filters(FilterSettings {
                enabled: Vec::new(),
                ..FilterSettings::default()
            })
            .expect("the settings are saved");
        let snapshot = state.snapshot();
        assert_eq!(snapshot.feed.entries.len(), 1);
        assert_eq!(snapshot.filtered_this_week.total, 1);
    }

    #[test]
    fn the_dry_run_reports_what_the_fixed_rules_would_hide_in_the_home_feed() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        state
            .set_filters(FilterSettings {
                enabled: Vec::new(),
                ..FilterSettings::default()
            })
            .expect("the settings are saved");
        state.receive(&promoted_page(&["first", "second"]));
        let preview = state.filter_preview();
        assert_eq!(preview.examined, 2);
        assert_eq!(preview.total, 2);
    }

    #[test]
    fn a_snapshot_after_an_appended_page_filters_only_the_new_entries() {
        let (_folder, mut state) = state();
        state.receive(&page(&["1", "2"], None));
        state.snapshot();
        let before = state.rules.applications();
        state.snapshot();
        assert_eq!(state.rules.applications(), before);
        state.receive(&page(&["3"], Some("bottom-after-1-2")));
        state.snapshot();
        assert_eq!(state.rules.applications(), before + 1);
    }

    #[test]
    fn changing_the_words_filters_every_entry_again() {
        let (_folder, mut state) = state();
        state.receive(&page(&["1", "2"], None));
        state.snapshot();
        let before = state.rules.applications();
        state.set_words(String::from("plugin"), vec![String::from("calm")]);
        state.snapshot();
        assert_eq!(state.rules.applications(), before + 2);
    }

    #[test]
    fn newer_posts_loaded_above_move_the_seen_marker_up_when_read() {
        let (_folder, mut state) = state();
        state.receive(&page(&["first", "second"], None));
        state.remember_position(&Surface::default(), vec![at("first", 0)]);
        state.receive(&page(&["newer"], Some("top-after-first-second")));
        state.remember_position(&Surface::default(), vec![at("second", 0)]);
        assert_eq!(state.snapshot().left_off.unwrap().0, "first");
        state.remember_position(&Surface::default(), vec![at("newer", 0)]);
        assert!(state.snapshot().left_off.is_none());
    }

    #[test]
    fn a_missing_or_first_seen_post_has_no_marker() {
        for shown in [["seen", "older"], ["other", "older"]] {
            let (_folder, mut state) = saved(r#"{"theme":"dark","forYouReading":{"seen":"seen"}}"#);
            state.receive(&page(&shown, None));
            assert!(state.snapshot().left_off.is_none());
        }
    }

    #[test]
    fn filtered_posts_above_the_seen_post_do_not_create_a_marker() {
        let (_folder, mut state) = saved(r#"{"theme":"dark","forYouReading":{"seen":"seen"}}"#);
        state.rules.set_hidden(vec!["new".into()]);
        state.receive(&page(&["new", "seen"], None));
        assert!(state.snapshot().left_off.is_none());
    }

    #[test]
    fn each_home_tab_keeps_its_own_seen_post_after_reopening() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        state.receive(&page(&["first"], None));
        state.receive(&captured(following(), &["second"], None));
        state.remember_position(&Surface::default(), vec![at("first", 0)]);
        state.remember_position(&following(), vec![at("second", 0)]);
        state.preferences.save_positions().unwrap();
        let mut reopened = State::new(Storage::single(folder.path().to_path_buf()));
        reopened.receive(&page(&["new-first", "first"], None));
        reopened.receive(&captured(following(), &["new-second", "second"], None));
        assert_eq!(reopened.snapshot().left_off.unwrap().0, "first");
        reopened.open(following());
        assert_eq!(reopened.snapshot().left_off.unwrap().0, "second");
    }

    fn resumed(preferences: &str, identifiers: &[&str]) -> (tempfile::TempDir, State) {
        let (folder, mut state) = saved(preferences);
        state.resume(
            HomeTab::ForYou,
            identifiers.iter().map(|value| entry(value)).collect(),
            None,
        );
        (folder, state)
    }

    #[test]
    fn a_resumed_home_is_shown_at_once_as_cached_while_the_session_resumes() {
        let (_folder, state) = resumed(r#"{"theme":"dark"}"#, &["first", "second"]);
        let snapshot = state.snapshot();
        assert_eq!(snapshot.session, Session::Resuming);
        assert_eq!(snapshot.feed.status, FeedStatus::Cached);
        assert_eq!(identifiers(&state), ["first", "second"]);
    }

    #[test]
    fn nothing_saved_keeps_the_session_starting() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        state.resume(HomeTab::ForYou, Vec::new(), None);
        assert_eq!(state.session(), Session::Starting);
        assert_eq!(status(&state), FeedStatus::Loading);
    }

    #[test]
    fn a_resumed_home_restores_the_saved_position_before_any_page() {
        let (_folder, state) = resumed(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":-40}]}}"#,
            &["first", "second", "third"],
        );
        assert_eq!(state.snapshot().restore_position, Some(at("second", -40)));
    }

    #[test]
    fn the_first_live_page_merges_over_a_resumed_home_and_keeps_its_anchor() {
        let (_folder, mut state) = resumed(
            r#"{"theme":"dark","forYouReading":{"positions":[{"identifier":"second","offset":-40}],"seen":"first"}}"#,
            &["first", "second", "third"],
        );
        let mut live = page(&["newest", "newer", "second"], None);
        if let Entry::Post(post) = &mut live.page.entries[2] {
            post.post.counts.likes = 9;
        }
        assert_eq!(state.receive(&live), Arrival::Merge);
        let snapshot = state.snapshot();
        assert_eq!(
            identifiers(&state),
            ["newest", "newer", "first", "second", "third"]
        );
        assert_eq!(snapshot.feed.status, FeedStatus::Ready);
        assert_eq!(snapshot.restore_position, Some(at("second", -40)));
        assert_eq!(snapshot.left_off, Some(EntryIdentifier("first".into())));
        assert_eq!(shown_post(&state, "second").counts.likes, 9);
        assert!(state.begin_load_more().is_some());
    }

    #[test]
    fn a_resumed_home_loads_more_only_after_the_live_page() {
        let (_folder, mut state) = resumed(r#"{"theme":"dark"}"#, &["first"]);
        assert!(state.begin_load_more().is_none());
        assert!(state.give_up_opening(&Surface::default()));
        assert_eq!(status(&state), FeedStatus::Ready);
    }

    #[test]
    fn a_live_home_page_never_replaces_the_feed_it_shows() {
        let mut state = ready();
        state.receive(&page(&["2"], Some("bottom-after-1")));
        state.receive(&page(&["0", "2"], None));
        assert_eq!(identifiers(&state), ["0", "1", "2"]);
        state.receive(&page(&["3"], Some("bottom-after-0-2")));
        assert_eq!(identifiers(&state), ["0", "1", "2", "3"]);
    }

    #[test]
    fn actions_on_a_resumed_home_wait_for_the_session_and_outlive_its_end() {
        let (_folder, mut state) = resumed(r#"{"theme":"dark"}"#, &["first"]);
        assert_eq!(state.act(like("first")), Begun::Queued);
        assert!(shown_post(&state, "first").is_liked);
        assert_eq!(state.snapshot().pending, [PostIdentifier("first".into())]);
        assert_eq!(state.next_action(), Step::Busy);
        for _ in 0..STEADY {
            state.observe(Location::SignIn);
        }
        assert_eq!(state.session(), Session::Expired);
        assert_eq!(identifiers(&state), ["first"]);
        assert!(shown_post(&state, "first").is_liked);
        assert_eq!(
            outgoing(&state),
            [(String::from("first"), Delivery::Waiting)]
        );
        assert_eq!(state.next_action(), Step::Busy);
    }

    #[test]
    fn a_resumed_session_signs_in_with_the_live_timeline() {
        let (_folder, mut state) = resumed(r#"{"theme":"dark"}"#, &["first"]);
        for _ in 0..STEADY {
            state.observe(Location::Timeline);
        }
        assert_eq!(state.session(), Session::SignedIn);
        assert_eq!(identifiers(&state), ["first"]);
    }

    #[test]
    fn the_saved_window_follows_the_reading_position_of_each_tab() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        let many: Vec<String> = (0..60).map(|index| index.to_string()).collect();
        let many: Vec<&str> = many.iter().map(String::as_str).collect();
        state.receive(&page(&many, None));
        state.receive(&captured(following(), &["other"], None));
        state.remember_position(&Surface::default(), vec![at("30", 0)]);
        let windows = state.home_windows();
        let (tab, for_you) = &windows[0];
        assert_eq!(*tab, HomeTab::ForYou);
        assert_eq!(for_you.first().unwrap().identifier().0, "20");
        assert_eq!(for_you.len(), 40);
        assert_eq!(windows[1].0, HomeTab::Following);
        assert_eq!(windows[1].1.len(), 1);
    }

    #[test]
    fn a_capture_that_arrives_while_the_session_is_starting_is_kept() {
        let (_folder, mut state) = state();
        let generation = state.capture_generation().unwrap();
        state.receive_capture(generation, &page(&["first"], None));
        assert_eq!(identifiers(&state), ["first"]);
        state.choose(Session::SignedIn);
        assert_eq!(state.capture_generation(), Some(generation));
    }

    #[test]
    fn a_capture_started_before_sign_out_cannot_restore_the_cache_after_sign_in() {
        let mut state = ready();
        let generation = state.capture_generation().unwrap();
        state.choose(Session::SignedOut);
        state.receive_capture(generation, &page(&["late"], None));
        assert!(identifiers(&state).is_empty());
        state.choose(Session::SignedIn);
        state.receive_capture(generation, &page(&["late"], None));
        assert!(identifiers(&state).is_empty());
        let generation = state.capture_generation().unwrap();
        state.receive_capture(generation, &page(&["current"], None));
        assert_eq!(identifiers(&state), ["current"]);
    }

    #[test]
    fn a_single_post_placeholder_is_not_a_cached_conversation() {
        let mut state = ready();
        let surface = Surface::Post {
            identifier: PostIdentifier("1".into()),
        };
        let mut placeholder = captured(surface.clone(), &["1"], None);
        placeholder.page.is_placeholder = true;
        state.receive(&placeholder);
        assert!(matches!(
            state.cached_post(&PostIdentifier("1".into())),
            Some(basalt_model::CachedPost::Post(_))
        ));
        state.receive(&captured(surface, &["1", "reply"], None));
        assert!(matches!(
            state.cached_post(&PostIdentifier("1".into())),
            Some(basalt_model::CachedPost::Conversation(_))
        ));
    }

    #[test]
    fn a_kept_surface_shows_its_filtered_cached_feed_beside_the_open_one() {
        let mut state = ready();
        let mut capture = captured(following(), &["kept", "promoted"], None);
        if let Entry::Post(post) = &mut capture.page.entries[1] {
            post.is_promoted = true;
        }
        state.receive(&capture);
        state.keep(vec![Surface::default(), following(), Surface::Bookmarks]);
        let snapshot = state.snapshot();
        assert_eq!(snapshot.kept.len(), 1);
        let kept = &snapshot.kept[0];
        assert_eq!(kept.surface, following());
        assert_eq!(kept.feed.status, FeedStatus::Ready);
        assert_eq!(
            kept.feed
                .entries
                .iter()
                .map(|entry| entry.identifier().0.as_str())
                .collect::<Vec<_>>(),
            ["kept"]
        );
        assert_eq!(kept.feed.filtered.len(), 1);
        assert!(kept.updated_at > 0);
    }

    #[test]
    fn a_kept_list_names_itself_with_the_list_it_shows() {
        let mut state = ready();
        let surface = Surface::List {
            identifier: String::from("list"),
        };
        let mut capture = captured(surface.clone(), &["kept"], None);
        capture.header = Some(list_header("Sync and storage"));
        state.receive(&capture);
        state.keep(vec![Surface::default(), surface.clone()]);
        let snapshot = state.snapshot();
        let kept = snapshot
            .kept
            .iter()
            .find(|kept| kept.surface == surface)
            .expect("the list is kept beside the open feed");
        assert_eq!(kept.title.as_deref(), Some("Sync and storage"));
    }

    #[test]
    fn a_kept_profile_names_itself_with_the_person_it_shows() {
        let mut state = ready();
        let surface = profile("mara", ProfileTab::Posts);
        let Header::Profile(mut visited) = profile_header("mara-identifier", "mara") else {
            unreachable!("the helper builds a profile header")
        };
        visited.name = String::from("Mara Vance");
        let mut capture = captured(surface.clone(), &["kept"], None);
        capture.header = Some(Header::Profile(visited));
        state.receive(&capture);
        state.keep(vec![Surface::default(), surface.clone()]);
        let snapshot = state.snapshot();
        let kept = snapshot
            .kept
            .iter()
            .find(|kept| kept.surface == surface)
            .expect("the profile is kept beside the open feed");
        assert_eq!(kept.title.as_deref(), Some("Mara Vance"));
    }

    #[test]
    fn a_kept_home_feed_has_no_name_of_its_own() {
        let mut state = ready();
        state.receive(&captured(following(), &["kept"], None));
        state.keep(vec![Surface::default(), following()]);
        let snapshot = state.snapshot();
        assert_eq!(snapshot.kept[0].title, None);
    }

    #[test]
    fn opening_a_kept_surface_makes_it_the_live_feed_and_keeps_the_previous_one() {
        let mut state = ready();
        state.receive(&captured(following(), &["other"], None));
        state.keep(vec![Surface::default(), following()]);
        state.open(following());
        let snapshot = state.snapshot();
        assert_eq!(snapshot.surface, following());
        assert_eq!(snapshot.kept.len(), 1);
        assert_eq!(snapshot.kept[0].surface, Surface::default());
    }

    #[test]
    fn nothing_is_kept_until_the_interface_asks() {
        let mut state = ready();
        state.receive(&captured(following(), &["other"], None));
        assert!(state.snapshot().kept.is_empty());
    }

    #[test]
    fn a_cached_feed_export_excludes_filtered_entries_without_changing_the_open_surface() {
        let (_folder, mut state) = state();
        let mut capture = captured(following(), &["visible", "hidden"], None);
        if let Entry::Post(post) = &mut capture.page.entries[1] {
            post.is_promoted = true;
        }
        state.receive(&capture);
        let output = state.cached_feed(&following()).unwrap();
        assert_eq!(
            output
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["visible"]
        );
        assert_eq!(state.surface(), &Surface::default());
        assert!(state.cached_feed(&Surface::Bookmarks).is_none());
    }

    #[test]
    fn exporting_the_author_thread_excludes_other_replies_and_keeps_reading_order() {
        let (_folder, mut state) = state();
        let surface = Surface::Post {
            identifier: PostIdentifier("focal".into()),
        };
        let mut capture = captured(surface.clone(), &["focal", "other", "reply"], None);
        for (position, body) in [
            (0, "first passage"),
            (1, "other passage"),
            (2, "second passage"),
        ] {
            if let Entry::Post(post) = &mut capture.page.entries[position] {
                post.post.text = vec![Fragment::Text { text: body.into() }];
                if position > 0 {
                    post.reply_to = Some(PostIdentifier("focal".into()));
                }
                if position == 1 {
                    post.post.author.identifier = AuthorIdentifier("other".into());
                }
            }
        }
        state.receive(&capture);
        assert!(state.export_thread().is_err());
        state.open(surface);
        let output = state.export_thread().unwrap();
        assert!(output.find("first passage").unwrap() < output.find("second passage").unwrap());
        assert!(!output.contains("other passage"));
    }

    #[test]
    fn the_open_post_exposes_only_its_connected_self_replies_in_reading_order() {
        let (_folder, mut state) = state();
        let surface = Surface::Post {
            identifier: PostIdentifier("focal".into()),
        };
        let mut capture = captured(
            surface.clone(),
            &["ancestor", "focal", "other", "reply"],
            None,
        );
        for (position, parent) in [(1, "ancestor"), (2, "focal"), (3, "focal")] {
            if let Entry::Post(post) = &mut capture.page.entries[position] {
                post.reply_to = Some(PostIdentifier(parent.into()));
                if position == 2 {
                    post.post.author.identifier = AuthorIdentifier("other".into());
                }
            }
        }
        state.receive(&capture);
        assert!(state.snapshot().thread.is_none());
        state.open(surface);
        let thread = state.snapshot().thread.expect("thread available");
        assert_eq!(
            thread
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["ancestor", "focal", "reply"]
        );
    }

    #[test]
    fn a_thread_prefers_the_longest_self_reply_chain_then_the_earliest_reply() {
        let (_folder, mut state) = state();
        let surface = Surface::Post {
            identifier: PostIdentifier("focal".into()),
        };
        let mut capture = captured(
            surface.clone(),
            &["focal", "new", "late", "early", "late-end", "early-end"],
            None,
        );
        for (position, parent, date) in [
            (1, "focal", "2026-03-01"),
            (2, "focal", "2026-02-01"),
            (3, "focal", "2026-01-01"),
            (4, "late", "2026-02-02"),
            (5, "early", "2026-01-02"),
        ] {
            if let Entry::Post(post) = &mut capture.page.entries[position] {
                post.reply_to = Some(PostIdentifier(parent.into()));
                post.post.created_at = date.into();
            }
        }
        state.receive(&capture);
        state.open(surface);
        let thread = state.snapshot().thread.unwrap();
        assert_eq!(
            thread
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["focal", "early", "early-end"]
        );
    }

    #[test]
    fn a_cached_conversation_keeps_its_author_thread_after_another_surface_opens() {
        let (_folder, mut state) = state();
        let focal = PostIdentifier("focal".into());
        let surface = Surface::Post {
            identifier: focal.clone(),
        };
        let mut capture = captured(surface.clone(), &["focal", "other", "reply"], None);
        for position in [1, 2] {
            if let Entry::Post(post) = &mut capture.page.entries[position] {
                post.reply_to = Some(focal.clone());
                if position == 1 {
                    post.post.author.identifier = AuthorIdentifier("other".into());
                }
            }
        }
        state.receive(&capture);
        state.open(surface);
        state.open(Surface::Bookmarks);
        let thread = state.cached_thread(&focal).expect("thread cached");
        assert_eq!(
            thread
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["focal", "reply"]
        );
        assert!(state.export_thread().is_err());
        assert!(
            state
                .cached_thread(&PostIdentifier("other".into()))
                .is_none()
        );
    }

    #[test]
    fn a_thread_stops_at_a_filtered_post_and_never_bridges_the_gap() {
        let (_folder, mut state) = state();
        let surface = Surface::Post {
            identifier: PostIdentifier("focal".into()),
        };
        let mut capture = captured(surface.clone(), &["focal", "hidden", "later"], None);
        if let Entry::Post(post) = &mut capture.page.entries[1] {
            post.reply_to = Some(PostIdentifier("focal".into()));
            post.is_promoted = true;
        }
        if let Entry::Post(post) = &mut capture.page.entries[2] {
            post.reply_to = Some(PostIdentifier("hidden".into()));
        }
        state.receive(&capture);
        state.open(surface);
        assert!(state.snapshot().thread.is_none());
    }

    #[test]
    fn a_thread_does_not_include_a_same_author_beyond_another_author() {
        let (_folder, mut state) = state();
        let surface = Surface::Post {
            identifier: PostIdentifier("focal".into()),
        };
        let mut capture = captured(surface.clone(), &["focal", "other", "later"], None);
        if let Entry::Post(post) = &mut capture.page.entries[1] {
            post.reply_to = Some(PostIdentifier("focal".into()));
            post.post.author.identifier = AuthorIdentifier("other".into());
        }
        if let Entry::Post(post) = &mut capture.page.entries[2] {
            post.reply_to = Some(PostIdentifier("other".into()));
        }
        state.receive(&capture);
        state.open(surface);
        assert!(state.snapshot().thread.is_none());
    }

    #[test]
    fn an_unanswered_surface_is_not_a_cached_feed() {
        let (_folder, mut state) = state();
        assert!(state.give_up_opening(&Surface::default()));
        assert!(state.cached_feed(&Surface::default()).is_none());
        state.receive(&page(&[], None));
        assert!(state.cached_feed(&Surface::default()).unwrap().is_empty());
    }

    #[test]
    fn a_cached_post_includes_its_unfiltered_conversation() {
        let (_folder, mut state) = state();
        let surface = Surface::Post {
            identifier: PostIdentifier("1".into()),
        };
        let mut capture = captured(surface, &["1", "2", "hidden"], None);
        if let Entry::Post(post) = &mut capture.page.entries[2] {
            post.is_promoted = true;
        }
        state.receive(&capture);
        let basalt_model::CachedPost::Conversation(output) =
            state.cached_post(&PostIdentifier("1".into())).unwrap()
        else {
            panic!("expected conversation")
        };
        assert_eq!(
            output
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["1", "2"]
        );
        assert!(
            state
                .cached_post(&PostIdentifier("hidden".into()))
                .is_none()
        );
        assert!(
            state
                .cached_post(&PostIdentifier("missing".into()))
                .is_none()
        );
    }

    fn conversation_of(state: &mut State) -> Surface {
        let surface = Surface::Post {
            identifier: PostIdentifier("focal".into()),
        };
        let mut capture = captured(
            surface.clone(),
            &["focal", "first", "answer", "second"],
            None,
        );
        for (position, parent) in [(1, "focal"), (2, "first"), (3, "focal")] {
            if let Entry::Post(post) = &mut capture.page.entries[position] {
                post.reply_to = Some(PostIdentifier(parent.into()));
            }
        }
        state.open(surface.clone());
        state.receive(&capture);
        surface
    }

    fn shown(state: &State) -> Vec<String> {
        state
            .snapshot()
            .feed
            .entries
            .iter()
            .map(|entry| entry.identifier().0.clone())
            .collect()
    }

    #[test]
    fn folding_a_reply_hides_its_branch_only_in_the_open_conversation() {
        let (_folder, mut state) = state();
        conversation_of(&mut state);
        state.set_collapsed(PostIdentifier("first".into()), true);
        assert_eq!(shown(&state), ["focal", "first", "second"]);
        state.open(Surface::default());
        state.set_collapsed(PostIdentifier("second".into()), true);
        conversation_of(&mut state);
        assert_eq!(shown(&state), ["focal", "first", "second"]);
        state.set_collapsed(PostIdentifier("first".into()), false);
        assert_eq!(shown(&state), ["focal", "first", "answer", "second"]);
    }

    #[test]
    fn turning_off_the_conversation_plugin_keeps_the_sites_order() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        conversation_of(&mut state);
        state
            .preferences
            .set_disabled_plugins(vec![String::from(CONVERSATION_PLUGIN)])
            .unwrap();
        state.set_collapsed(PostIdentifier("first".into()), true);
        let snapshot = state.snapshot();
        let levels: Vec<usize> = snapshot
            .feed
            .entries
            .iter()
            .filter_map(|entry| match entry {
                Entry::Post(post) => post.line.as_ref().map(|line| line.rails.len()),
                _ => None,
            })
            .collect();
        assert_eq!(shown(&state), ["focal", "first", "answer", "second"]);
        assert_eq!(levels, [0, 0, 0, 0]);
    }

    #[test]
    fn a_visible_quoted_post_can_be_read_from_the_cache() {
        let (_folder, mut state) = state();
        let mut capture = page(&["outer"], None);
        if let Entry::Post(entry) = &mut capture.page.entries[0] {
            entry.post.quote = Some(Box::new(crate::feed::tests::make_post("quoted")));
        }
        state.receive(&capture);
        let basalt_model::CachedPost::Post(output) =
            state.cached_post(&PostIdentifier("quoted".into())).unwrap()
        else {
            panic!("expected post")
        };
        assert_eq!(output.identifier.0, "quoted");
    }

    #[test]
    fn a_conversation_without_its_focal_post_still_returns_the_requested_post() {
        let (_folder, mut state) = state();
        state.receive(&page(&["1"], None));
        let conversation = Surface::Post {
            identifier: PostIdentifier("1".into()),
        };
        state.receive(&captured(conversation, &["2"], None));
        let basalt_model::CachedPost::Conversation(output) =
            state.cached_post(&PostIdentifier("1".into())).unwrap()
        else {
            panic!("expected conversation")
        };
        assert_eq!(
            output
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["1", "2"]
        );
    }

    #[test]
    fn a_missing_focal_post_follows_visible_ancestors_and_precedes_replies() {
        let (_folder, mut state) = state();
        state.receive(&page(&["focal"], None));
        let surface = Surface::Post {
            identifier: PostIdentifier("focal".into()),
        };
        let mut capture = captured(surface, &["ancestor", "hidden", "reply"], None);
        capture.page.focal_position = Some(2);
        if let Entry::Post(entry) = &mut capture.page.entries[1] {
            entry.is_promoted = true;
        }
        state.receive(&capture);
        let basalt_model::CachedPost::Conversation(output) =
            state.cached_post(&PostIdentifier("focal".into())).unwrap()
        else {
            panic!("expected conversation")
        };
        assert_eq!(
            output
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["ancestor", "focal", "reply"]
        );
    }

    #[test]
    fn cached_feed_metadata_counts_only_visible_posts_and_records_an_update() {
        let (_folder, mut state) = state();
        assert!(state.cached_feed_metadata(&following()).is_none());
        let mut capture = captured(following(), &["visible", "hidden"], None);
        if let Entry::Post(post) = &mut capture.page.entries[1] {
            post.is_promoted = true;
        }
        state.receive(&capture);
        let metadata = state.cached_feed_metadata(&following()).unwrap();
        assert_eq!(metadata.count, 1);
        assert!(metadata.updated_at > 0);
    }

    #[test]
    fn a_cached_notification_feed_exports_only_unfiltered_posts() {
        let (_folder, mut state) = state();
        let surface = Surface::notifications(basalt_model::NotificationsTab::All);
        let notification = |identifier: &str, text: &str| {
            let Entry::Post(mut entry) = entry(identifier) else {
                unreachable!();
            };
            entry.post.text = vec![Fragment::Text { text: text.into() }];
            Entry::Notification(basalt_model::NotificationEntry {
                identifier: EntryIdentifier(identifier.into()),
                notification: basalt_model::Notification {
                    identifier: basalt_model::NotificationIdentifier(identifier.into()),
                    kind: basalt_model::NotificationKind::Mentioned,
                    people: vec![],
                    people_count: 0,
                    message: vec![],
                    created_at: String::new(),
                    post: Some(entry.post),
                    target: None,
                    is_unread: false,
                },
            })
        };
        let mut capture = captured(surface.clone(), &[], None);
        capture.page.entries = vec![
            notification("visible", "calm"),
            notification("hidden", "giveaway"),
        ];
        state.receive(&capture);
        let output = state.cached_feed(&surface).unwrap();
        assert_eq!(
            output
                .iter()
                .map(|post| post.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["visible"]
        );
        assert!(
            state
                .cached_post(&PostIdentifier("visible".into()))
                .is_some()
        );
        assert!(
            state
                .cached_post(&PostIdentifier("hidden".into()))
                .is_none()
        );
    }

    #[test]
    fn the_menu_bar_shows_the_three_newest_notifications_and_the_waiting_posts() {
        let mut state = ready();
        let surface = Surface::notifications(basalt_model::NotificationsTab::All);
        let notification = |identifier: &str, is_unread: bool| {
            Entry::Notification(basalt_model::NotificationEntry {
                identifier: EntryIdentifier(identifier.into()),
                notification: basalt_model::Notification {
                    identifier: basalt_model::NotificationIdentifier(identifier.into()),
                    kind: basalt_model::NotificationKind::Liked,
                    people: vec![Author {
                        identifier: AuthorIdentifier(String::from("reader")),
                        name: String::from("Reader"),
                        handle: String::from("reader"),
                        avatar: None,
                        is_verified: false,
                        joined_at: None,
                    }],
                    people_count: 1,
                    message: vec![Fragment::Text {
                        text: String::from("Reader liked your post"),
                    }],
                    created_at: String::from("2026-12-12T09:41:00.000Z"),
                    post: None,
                    target: None,
                    is_unread,
                },
            })
        };
        let mut capture = captured(surface, &[], None);
        capture.page.entries = vec![
            notification("newest", true),
            notification("second", false),
            notification("third", false),
            notification("oldest", false),
        ];
        state.receive(&capture);
        state.open(Surface::default());
        state.remember_position(&Surface::default(), vec![at("1", 0)]);
        state.receive(&page(&["2", "1"], None));
        let tray = state.snapshot().tray;
        assert_eq!(
            tray.notifications
                .iter()
                .map(|row| row.identifier.0.as_str())
                .collect::<Vec<_>>(),
            ["newest", "second", "third"]
        );
        assert!(tray.notifications[0].is_unread);
        assert_eq!(tray.notifications[0].names, ["Reader"]);
        assert_eq!(tray.new_posts, 1);
        assert_eq!(tray.paused_until, None);
    }

    #[test]
    fn pausing_updates_tells_the_menu_bar_when_they_come_back() {
        let mut state = ready();
        let now = SystemTime::now();
        state.pause_updates(now);
        assert!(state.are_updates_paused(now));
        let paused_until = state
            .snapshot()
            .tray
            .paused_until
            .expect("an hour from now");
        assert!(paused_until >= epoch_seconds(now + crate::tray::PAUSE).expect("an epoch second"));
        state.resume_updates();
        assert!(!state.are_updates_paused(now));
        assert_eq!(state.snapshot().tray.paused_until, None);
    }

    #[test]
    fn quiet_rules_restore_from_disk_and_undo_updates_the_feed() {
        let folder = tempfile::tempdir().unwrap();
        let mut state = State::new(Storage::single(folder.path().to_path_buf()));
        state.receive(&page(&["1", "2"], None));
        state.set_hidden("1".into(), true).expect("hidden");
        assert_eq!(identifiers(&state), vec!["2"]);
        assert_eq!(
            state.snapshot().feed.filtered[0].reason,
            basalt_model::Reason::Hidden
        );
        state.set_muted("AUTHOR".into(), true).expect("muted");
        assert!(identifiers(&state).is_empty());
        let mut reopened = State::new(Storage::single(folder.path().to_path_buf()));
        reopened.receive(&page(&["1", "2"], None));
        assert!(identifiers(&reopened).is_empty());
        reopened.set_hidden("1".into(), false).expect("restored");
        assert!(identifiers(&reopened).is_empty());
        reopened.set_muted("author".into(), false).expect("unmuted");
        assert_eq!(identifiers(&reopened), vec!["1", "2"]);
    }

    #[test]
    fn exporting_cached_posts_keeps_the_requested_order_and_rejects_missing_posts() {
        let (_folder, mut state) = state();
        state.receive(&page(&["1", "2"], None));
        let identifiers = [PostIdentifier("2".into()), PostIdentifier("1".into())];
        let output = state
            .export(&identifiers, crate::ExportFormat::Json)
            .unwrap();
        assert!(
            output.find("\"identifier\": \"2\"").unwrap()
                < output.find("\"identifier\": \"1\"").unwrap()
        );
        assert!(matches!(
            state.export(
                &[PostIdentifier("missing".into())],
                crate::ExportFormat::Markdown
            ),
            Err(crate::EngineError::PostUnavailable)
        ));
    }

    fn status(state: &State) -> FeedStatus {
        state.snapshot().feed.status
    }

    struct RefreshDouble {
        state: RefCell<State>,
        generation: u64,
        scrolls: Cell<u32>,
    }

    impl Refresh for RefreshDouble {
        fn is_signed_in(&self) -> bool {
            self.state.borrow().session() == Session::SignedIn
        }

        fn is_home(&self) -> bool {
            self.state
                .borrow()
                .can_refresh(self.generation, Instant::now())
        }

        fn is_paused(&self) -> bool {
            self.state.borrow().are_updates_paused(SystemTime::now())
        }

        fn scroll_to_top(&self) -> bool {
            self.scrolls.set(self.scrolls.get() + 1);
            true
        }
    }

    #[test]
    fn an_arrival_does_not_scroll_and_a_tick_during_pursuit_does_nothing() {
        let mut state = ready();
        let generation = state.refresh_generation();
        state.begin_load_more().expect("a request");
        let double = RefreshDouble {
            state: RefCell::new(state),
            generation,
            scrolls: Cell::new(0),
        };
        assert!(!refresh::refresh(&double));
        double
            .state
            .borrow_mut()
            .receive(&page(&["2"], Some("bottom-after-1")));
        assert_eq!(double.scrolls.get(), 0);
        assert!(!refresh::refresh(&double));
        assert_eq!(double.scrolls.get(), 0);
    }

    #[test]
    fn a_tick_for_the_old_tab_does_not_scroll_after_a_switch() {
        let state = ready();
        let generation = state.refresh_generation();
        let double = RefreshDouble {
            state: RefCell::new(state),
            generation,
            scrolls: Cell::new(0),
        };
        double.state.borrow_mut().open(following());
        assert!(!refresh::refresh(&double));
        assert_eq!(double.scrolls.get(), 0);
    }

    #[test]
    fn a_captured_header_appears_only_on_its_surface() {
        let (_folder, mut state) = state();
        let mut capture = captured(following(), &["1"], None);
        capture.header = Some(list_header("first"));
        state.receive(&capture);
        assert_eq!(state.snapshot().header, None);
        state.open(following());
        assert_eq!(state.snapshot().header, Some(list_header("first")));
    }

    #[test]
    fn a_later_page_without_a_header_keeps_the_previous_header() {
        let (_folder, mut state) = state();
        let mut capture = page(&["1"], None);
        capture.header = Some(list_header("first"));
        state.receive(&capture);
        state.receive(&page(&["2"], Some("bottom-after-1")));
        assert_eq!(state.snapshot().header, Some(list_header("first")));
        capture.header = Some(list_header("replacement"));
        state.receive(&capture);
        assert_eq!(state.snapshot().header, Some(list_header("replacement")));
    }

    #[test]
    fn a_late_profile_page_never_changes_another_profiles_feed() {
        let (_folder, mut state) = state();
        let mut first_header = captured(profile("Alice", ProfileTab::Posts), &[], None);
        first_header.header = Some(profile_header("a", "Alice"));
        state.receive(&first_header);
        let mut second_header = captured(profile("Bob", ProfileTab::Posts), &[], None);
        second_header.header = Some(profile_header("b", "Bob"));
        state.receive(&second_header);
        state.open(profile("BOB", ProfileTab::Posts));
        let mut second = captured(profile("", ProfileTab::Posts), &["bob-post"], None);
        second.profile_identifier = Some(AuthorIdentifier("b".into()));
        state.receive(&second);
        let mut late = captured(profile("", ProfileTab::Posts), &["alice-post"], None);
        late.profile_identifier = Some(AuthorIdentifier("a".into()));
        state.receive(&late);
        assert_eq!(state.snapshot().surface, profile("bob", ProfileTab::Posts));
        assert_eq!(identifiers(&state), ["bob-post"]);
        state.open(profile("ALICE", ProfileTab::Posts));
        assert_eq!(identifiers(&state), ["alice-post"]);
        assert_eq!(state.snapshot().header, Some(profile_header("a", "Alice")));
    }

    #[test]
    fn an_unknown_profile_identifier_does_not_change_the_open_feed() {
        let (_folder, mut state) = state();
        state.open(profile("bob", ProfileTab::Posts));
        state.receive(&captured(
            profile("bob", ProfileTab::Posts),
            &["bob-post"],
            None,
        ));
        let mut page = captured(profile("", ProfileTab::Posts), &["unknown-post"], None);
        page.profile_identifier = Some(AuthorIdentifier("unknown".into()));
        assert_eq!(state.receive(&page), Arrival::Ignored);
        assert_eq!(identifiers(&state), ["bob-post"]);
    }

    #[test]
    fn a_profile_header_does_not_clear_its_existing_feed() {
        let (_folder, mut state) = state();
        state.open(profile("reader", ProfileTab::Posts));
        state.receive(&captured(
            profile("reader", ProfileTab::Posts),
            &["post"],
            None,
        ));
        let mut header = captured(profile("reader", ProfileTab::Posts), &[], None);
        header.page = Page::default();
        header.header = Some(profile_header("a", "reader"));
        state.receive(&header);
        assert_eq!(identifiers(&state), ["post"]);
    }

    #[test]
    fn a_profile_header_keeps_its_own_handle_even_when_another_profile_is_open() {
        let (_folder, mut state) = state();
        state.open(profile("someoneelse", ProfileTab::Posts));
        let mut header = captured(profile("juniperhale", ProfileTab::Posts), &[], None);
        header.header = Some(profile_header("4200000001", "juniperhale"));
        state.receive(&header);
        state.open(profile("juniperhale", ProfileTab::Posts));
        assert!(state.snapshot().header.is_some());
        state.open(profile("someoneelse", ProfileTab::Posts));
        assert!(state.snapshot().header.is_none());
    }

    #[test]
    fn a_profile_header_answers_for_every_tab_of_its_handle() {
        let (_folder, mut state) = state();
        state.open(profile("juniperhale", ProfileTab::Posts));
        let mut header = captured(profile("juniperhale", ProfileTab::Posts), &["1"], None);
        header.header = Some(profile_header("4200000001", "juniperhale"));
        state.receive(&header);
        state.open(profile("juniperhale", ProfileTab::Replies));
        assert_eq!(
            state.snapshot().header,
            Some(profile_header("4200000001", "juniperhale"))
        );
    }

    #[test]
    fn a_captured_viewer_reaches_the_snapshot() {
        let (_folder, mut state) = state();
        assert_eq!(state.snapshot().viewer, None);
        state.set_viewer(String::from("juniperhale"));
        assert_eq!(state.snapshot().viewer.as_deref(), Some("juniperhale"));
    }

    fn list_header(name: &str) -> basalt_model::Header {
        basalt_model::Header::List(basalt_model::List {
            identifier: basalt_model::ListIdentifier(String::from("list")),
            name: String::from(name),
            description: None,
            banner: None,
            members: None,
            followers: None,
            member_summary: None,
            follower_summary: None,
            member_avatars: vec![],
            owner: None,
            is_private: false,
        })
    }

    #[test]
    fn the_first_page_makes_the_feed_ready_without_changing_the_session() {
        let (_folder, mut state) = state();
        state.receive(&page(&["1"], None));
        let snapshot = state.snapshot();
        assert_eq!(snapshot.session, Session::Starting);
        assert_eq!(snapshot.feed.status, FeedStatus::Ready);
        assert_eq!(snapshot.feed.entries.len(), 1);
    }

    #[test]
    fn refresh_waits_for_the_pursuit_and_its_settle_time() {
        let mut state = ready();
        let now = std::time::Instant::now();
        let tick = state.refresh_generation();
        let pursuit = state.begin_load_more().expect("a request");
        assert!(!state.can_refresh(tick, now));
        state.receive(&page(&["2"], Some("bottom-after-1")));
        assert!(!state.can_refresh(tick, now));
        state.finish_pursuit(pursuit, now);
        assert!(!state.can_refresh(tick, now + std::time::Duration::from_secs(1)));
        assert!(state.can_refresh(tick, now + std::time::Duration::from_secs(2)));
    }

    #[test]
    fn switching_tabs_cancels_an_old_refresh_even_after_returning() {
        let mut state = ready();
        let tick = state.refresh_generation();
        state.open(following());
        assert!(!state.can_refresh(tick, std::time::Instant::now()));
        state.open(Surface::default());
        assert!(!state.can_refresh(tick, std::time::Instant::now()));
        assert!(state.can_refresh(state.refresh_generation(), std::time::Instant::now()));
    }

    #[test]
    fn load_more_waits_for_the_first_page() {
        let (_folder, mut state) = state();
        assert_eq!(state.begin_load_more(), None);
        assert_eq!(status(&state), FeedStatus::Loading);
    }

    #[test]
    fn load_more_is_not_started_twice() {
        let mut state = ready();
        assert!(state.begin_load_more().is_some());
        assert_eq!(state.begin_load_more(), None);
        assert_eq!(status(&state), FeedStatus::LoadingMore);
    }

    #[test]
    fn the_next_page_ends_loading_more() {
        let mut state = ready();
        let generation = state.begin_load_more().expect("a request");
        state.receive(&page(&["2"], Some("bottom-after-1")));
        assert_eq!(status(&state), FeedStatus::Ready);
        assert!(!state.is_loading_more(generation));
        assert!(!state.settle(generation));
    }

    #[test]
    fn new_posts_polled_at_the_top_keep_loading_more_waiting() {
        let mut state = ready();
        let generation = state.begin_load_more().expect("a request");
        state.receive(&page(&["0"], Some("top-after-1")));
        assert_eq!(status(&state), FeedStatus::LoadingMore);
        assert!(state.is_loading_more(generation));
        assert_eq!(identifiers(&state), ["0", "1"]);
    }

    #[test]
    fn a_page_that_never_comes_settles_back_to_ready() {
        let mut state = ready();
        let generation = state.begin_load_more().expect("a request");
        assert!(state.settle(generation));
        assert_eq!(status(&state), FeedStatus::Ready);
    }

    #[test]
    fn an_old_timeout_does_not_settle_a_newer_request() {
        let mut state = ready();
        let first = state.begin_load_more().expect("a request");
        state.receive(&page(&["2"], Some("bottom-after-1")));
        let second = state.begin_load_more().expect("a request");
        assert!(!state.settle(first));
        assert!(state.is_loading_more(second));
    }

    #[test]
    fn the_sign_in_page_expires_the_session_and_keeps_what_was_saved() {
        let mut state = ready();
        for _ in 0..STEADY {
            state.observe(Location::SignIn);
        }
        let snapshot = state.snapshot();
        assert_eq!(snapshot.session, Session::Expired);
        assert_eq!(identifiers(&state), ["1"]);
        assert!(!state.can_send());
        assert_eq!(state.act(like("1")), Begun::Ignored);
    }

    #[test]
    fn another_reader_signing_in_forgets_the_feed_of_the_one_before() {
        let mut state = ready();
        assert!(!state.set_viewer(String::from("reader")));
        assert!(!state.set_viewer(String::from("Reader")));
        assert_eq!(identifiers(&state), ["1"]);
        assert!(state.set_viewer(String::from("another")));
        assert!(state.snapshot().feed.entries.is_empty());
        assert_eq!(state.snapshot().viewer.as_deref(), Some("another"));
    }

    #[test]
    fn a_page_that_wanders_off_forgets_the_feed_when_signed_out() {
        let mut state = ready();
        for _ in 0..ABANDONED {
            state.observe(Location::Elsewhere);
        }
        let snapshot = state.snapshot();
        assert_eq!(snapshot.session, Session::SignedOut);
        assert_eq!(snapshot.feed.status, FeedStatus::Loading);
        assert!(snapshot.feed.entries.is_empty());
    }

    #[test]
    fn choosing_signed_out_forgets_cached_feeds() {
        let mut state = ready();
        state.choose(Session::SignedOut);
        assert!(state.snapshot().feed.entries.is_empty());
    }

    #[test]
    fn observing_reports_only_real_changes() {
        let (_folder, mut state) = state();
        assert!(!state.observe(Location::SignIn));
        assert!(!state.observe(Location::SignIn));
        assert!(state.observe(Location::SignIn));
        assert!(!state.observe(Location::SignIn));
    }

    #[test]
    fn choosing_to_sign_in_is_not_undone_by_the_page_before_it_navigates() {
        let (_folder, mut state) = state();
        for _ in 0..STEADY {
            state.observe(Location::Timeline);
        }
        state.choose(Session::SigningIn);
        assert!(!state.observe(Location::Timeline));
        assert_eq!(state.session(), Session::SigningIn);
    }

    #[test]
    fn opening_a_surface_shows_its_cached_feed_at_once() {
        let mut state = ready();
        state.open(following());
        let opened = state.snapshot();
        assert_eq!(opened.surface, following());
        assert_eq!(opened.feed.status, FeedStatus::Loading);
        assert!(opened.feed.entries.is_empty());
        state.open(Surface::default());
        assert_eq!(status(&state), FeedStatus::Ready);
        assert_eq!(identifiers(&state), ["1"]);
    }

    #[test]
    fn a_page_for_another_surface_does_not_change_the_feed_shown() {
        let mut state = ready();
        state.receive(&captured(following(), &["9"], None));
        assert_eq!(state.snapshot().surface, Surface::default());
        assert_eq!(identifiers(&state), ["1"]);
        state.open(following());
        assert_eq!(identifiers(&state), ["9"]);
        assert_eq!(status(&state), FeedStatus::Ready);
    }

    #[test]
    fn a_surface_that_never_answers_ends_up_ready_and_empty() {
        let mut state = ready();
        state.open(following());
        assert!(!state.give_up_opening(&Surface::default()));
        assert!(state.give_up_opening(&following()));
        assert_eq!(status(&state), FeedStatus::Ready);
        assert!(!state.give_up_opening(&following()));
    }

    #[test]
    fn signing_out_forgets_every_cached_feed_but_keeps_the_surface() {
        let mut state = ready();
        state.receive(&captured(following(), &["9"], None));
        state.open(following());
        state.choose(Session::SignedOut);
        assert_eq!(state.snapshot().surface, following());
        assert!(state.snapshot().feed.entries.is_empty());
        state.open(Surface::default());
        assert!(state.snapshot().feed.entries.is_empty());
    }

    #[test]
    fn a_post_in_any_cached_feed_has_its_permalink() {
        let mut state = ready();
        state.open(following());
        assert_eq!(
            state.permalink(&PostIdentifier(String::from("1"))),
            Some(String::new())
        );
    }

    #[test]
    fn a_trend_capture_fills_the_snapshot_without_touching_the_feed() {
        let mut state = ready();
        let capture = Capture {
            surface: Surface::default(),
            header: None,
            profile_identifier: None,
            page: Page::default(),
            trends: vec![Trend {
                name: String::from("#slowweb"),
                context: Some(String::from("Trending in Example")),
                post_count: Some(String::from("18.2K posts")),
                query: String::from("#slowweb"),
            }],
        };
        assert_eq!(state.receive(&capture), Arrival::Ignored);
        assert_eq!(state.snapshot().trends, capture.trends);
        assert_eq!(identifiers(&state), ["1"]);
        assert_eq!(state.snapshot().surface, Surface::default());
    }

    #[test]
    fn trends_carry_the_moment_they_arrived_and_keep_it_until_they_change() {
        let mut state = ready();
        let trend = |name: &str| Trend {
            name: String::from(name),
            context: None,
            post_count: None,
            query: String::from(name),
        };
        let capture = |trends: Vec<Trend>| Capture {
            surface: Surface::default(),
            header: None,
            profile_identifier: None,
            page: Page::default(),
            trends,
        };
        assert_eq!(state.snapshot().trends_updated_at, None);
        state.receive(&capture(vec![trend("#slowweb")]));
        let arrived = state.snapshot().trends_updated_at;
        assert!(arrived.is_some());
        state.receive(&capture(vec![trend("#slowweb")]));
        assert_eq!(state.snapshot().trends_updated_at, arrived);
        state.receive(&capture(vec![trend("#fieldnotes")]));
        assert!(state.snapshot().trends_updated_at >= arrived);
    }

    fn like(identifier: &str) -> Action {
        Action::Like {
            identifier: PostIdentifier(String::from(identifier)),
        }
    }

    fn unlike(identifier: &str) -> Action {
        Action::Unlike {
            identifier: PostIdentifier(String::from(identifier)),
        }
    }

    fn shown_post(state: &State, identifier: &str) -> Post {
        state
            .snapshot()
            .feed
            .entries
            .into_iter()
            .find_map(|entry| match entry {
                Entry::Post(entry) if entry.post.identifier.0 == identifier => Some(entry.post),
                _ => None,
            })
            .expect("the post is shown")
    }

    fn liked(state: &State, identifier: &str) -> (bool, u32) {
        let post = shown_post(state, identifier);
        (post.is_liked, post.counts.likes)
    }

    fn running(state: &mut State) -> u64 {
        match state.next_action() {
            Step::Run { token, .. } => token,
            other => panic!("expected an action to run, found {other:?}"),
        }
    }

    fn confirmed(kind: ActionKind, identifier: &str) -> Confirmation {
        Confirmation::Succeeded {
            kind,
            identifier: PostIdentifier(String::from(identifier)),
        }
    }

    fn failed(kind: ActionKind, identifier: &str) -> Confirmation {
        Confirmation::Failed {
            kind,
            identifier: PostIdentifier(String::from(identifier)),
        }
    }

    fn liked_page(identifiers: &[&str]) -> Capture {
        let mut capture = page(identifiers, None);
        for entry in &mut capture.page.entries {
            if let Entry::Post(entry) = entry {
                entry.post.is_liked = true;
                entry.post.counts.likes = 1;
            }
        }
        capture
    }

    #[test]
    fn an_action_changes_the_post_at_once_in_every_cached_feed_and_marks_it_pending() {
        let mut state = ready();
        state.receive(&captured(following(), &["1"], None));
        assert_eq!(state.act(like("1")), Begun::Queued);
        assert_eq!(liked(&state, "1"), (true, 1));
        assert_eq!(
            state.snapshot().pending,
            [PostIdentifier(String::from("1"))]
        );
        state.open(following());
        assert!(shown_post(&state, "1").is_liked);
    }

    #[test]
    fn a_like_and_a_bookmark_on_one_post_are_both_shown_at_once() {
        let mut state = ready();
        state.act(like("1"));
        assert_eq!(
            state.act(Action::Bookmark {
                identifier: PostIdentifier(String::from("1")),
            }),
            Begun::Queued
        );
        let post = shown_post(&state, "1");
        assert!(post.is_liked && post.is_bookmarked);
        assert_eq!(
            state.snapshot().pending,
            [PostIdentifier(String::from("1"))]
        );
    }

    #[test]
    fn a_gesture_for_the_state_already_shown_changes_nothing() {
        let mut state = ready();
        assert_eq!(state.act(unlike("1")), Begun::Ignored);
        state.act(like("1"));
        assert_eq!(state.act(like("1")), Begun::Ignored);
        assert_eq!(liked(&state, "1"), (true, 1));
    }

    #[test]
    fn a_second_tap_before_the_action_runs_withdraws_it_and_sends_nothing() {
        let mut state = ready();
        state.act(like("1"));
        assert_eq!(state.act(unlike("1")), Begun::Withdrawn);
        assert_eq!(liked(&state, "1"), (false, 0));
        assert!(state.snapshot().pending.is_empty());
        assert_eq!(state.next_action(), Step::Idle);
    }

    #[test]
    fn a_second_tap_while_the_action_runs_shows_the_undo_at_once_and_queues_it() {
        let mut state = ready();
        state.act(like("1"));
        let token = running(&mut state);
        assert_eq!(state.act(unlike("1")), Begun::Queued);
        assert_eq!(liked(&state, "1"), (false, 0));
        assert_eq!(
            state.confirm(&confirmed(ActionKind::Like, "1")),
            Some(token)
        );
        assert_eq!(liked(&state, "1"), (false, 0));
        assert_eq!(
            state.next_action(),
            Step::Run {
                token: token + 1,
                action: unlike("1")
            }
        );
        state.receive(&liked_page(&["1"]));
        assert_eq!(liked(&state, "1"), (false, 0));
    }

    #[test]
    fn a_third_tap_withdraws_the_queued_undo_and_keeps_the_running_wish() {
        let mut state = ready();
        state.act(like("1"));
        running(&mut state);
        state.act(unlike("1"));
        assert_eq!(state.act(like("1")), Begun::Withdrawn);
        assert_eq!(liked(&state, "1"), (true, 1));
        assert_eq!(state.next_action(), Step::Busy);
    }

    #[test]
    fn when_the_first_action_fails_its_waiting_undo_is_dropped_without_a_notice() {
        let mut state = ready();
        state.act(like("1"));
        let token = running(&mut state);
        state.act(unlike("1"));
        assert_eq!(state.confirm(&failed(ActionKind::Like, "1")), Some(token));
        assert_eq!(liked(&state, "1"), (false, 0));
        assert!(state.snapshot().pending.is_empty());
        assert_eq!(state.snapshot().notice, None);
        assert_eq!(state.next_action(), Step::Idle);
    }

    #[test]
    fn a_reply_with_no_text_is_not_accepted() {
        let mut state = ready();
        assert_eq!(
            state.act(Action::Reply {
                identifier: PostIdentifier(String::from("1")),
                text: String::from("  "),
            }),
            Begun::Ignored
        );
        assert!(state.snapshot().pending.is_empty());
        assert!(state.snapshot().outgoing.is_empty());
    }

    #[test]
    fn actions_wait_until_the_reader_is_signed_in() {
        let (_folder, mut state) = state();
        state.receive(&page(&["1"], None));
        assert_eq!(state.act(like("1")), Begun::Ignored);
    }

    #[test]
    fn a_confirmation_settles_the_running_action_and_keeps_the_change() {
        let mut state = ready();
        state.act(like("1"));
        let token = running(&mut state);
        assert_eq!(
            state.confirm(&confirmed(ActionKind::Like, "1")),
            Some(token)
        );
        assert!(state.snapshot().pending.is_empty());
        assert_eq!(liked(&state, "1"), (true, 1));
        assert_eq!(state.snapshot().notice, None);
        assert_eq!(state.next_action(), Step::Idle);
    }

    #[test]
    fn a_confirmation_for_an_action_not_yet_running_settles_nothing() {
        let mut state = ready();
        state.receive(&page(&["1", "2"], None));
        state.act(like("1"));
        state.act(like("2"));
        running(&mut state);
        assert_eq!(state.confirm(&confirmed(ActionKind::Like, "2")), None);
        assert_eq!(state.snapshot().pending.len(), 2);
        assert_eq!(liked(&state, "2"), (true, 1));
    }

    #[test]
    fn a_failure_reverts_the_post_and_leaves_a_notice_without_its_text() {
        let mut state = ready();
        state.act(like("1"));
        running(&mut state);
        assert!(state.confirm(&failed(ActionKind::Like, "1")).is_some());
        assert_eq!(liked(&state, "1"), (false, 0));
        assert!(state.snapshot().pending.is_empty());
        assert_eq!(
            state.snapshot().notice.map(|notice| notice.text),
            Some(String::from("Could not like this post"))
        );
    }

    #[test]
    fn a_failed_wish_stays_on_its_post_so_the_reader_can_try_again() {
        let mut state = ready();
        state.act(like("1"));
        running(&mut state);
        state.confirm(&failed(ActionKind::Like, "1"));
        assert_eq!(liked(&state, "1"), (false, 0));
        assert_eq!(
            state.snapshot().outgoing,
            vec![Outgoing::Action {
                post: PostIdentifier(String::from("1")),
                kind: ActionKind::Like,
                delivery: Delivery::Failed
            }]
        );
        assert_eq!(state.act(like("1")), Begun::Queued);
        assert_eq!(liked(&state, "1"), (true, 1));
        assert_eq!(
            state.snapshot().outgoing,
            vec![Outgoing::Action {
                post: PostIdentifier(String::from("1")),
                kind: ActionKind::Like,
                delivery: Delivery::Sending
            }]
        );
    }

    #[test]
    fn an_action_with_no_confirmation_in_time_is_reverted_once() {
        let mut state = ready();
        state.act(Action::Bookmark {
            identifier: PostIdentifier(String::from("1")),
        });
        let token = running(&mut state);
        assert!(state.abandon(token));
        assert!(!shown_post(&state, "1").is_bookmarked);
        assert!(!state.abandon(token));
        assert_eq!(
            state.snapshot().notice.map(|notice| notice.identifier),
            Some(1)
        );
    }

    #[test]
    fn a_late_success_after_a_revert_shows_what_the_site_did() {
        let mut state = ready();
        state.act(like("1"));
        let token = running(&mut state);
        state.abandon(token);
        assert_eq!(state.confirm(&confirmed(ActionKind::Like, "1")), None);
        assert_eq!(liked(&state, "1"), (true, 1));
    }

    #[test]
    fn a_stale_page_while_an_action_is_pending_keeps_the_change() {
        let mut state = ready();
        state.act(like("1"));
        state.receive(&page(&["1"], None));
        assert_eq!(liked(&state, "1"), (true, 1));
    }

    #[test]
    fn a_stale_page_right_after_the_confirmation_keeps_the_change() {
        let mut state = ready();
        state.act(like("1"));
        let token = running(&mut state);
        state.confirm(&confirmed(ActionKind::Like, "1"));
        state.receive(&page(&["1"], None));
        assert_eq!(liked(&state, "1"), (true, 1));
        assert!(state.release(token));
        state.receive(&page(&["1"], None));
        assert_eq!(liked(&state, "1"), (false, 0));
    }

    #[test]
    fn a_page_that_agrees_with_the_change_ends_the_hold() {
        let mut state = ready();
        state.act(like("1"));
        let token = running(&mut state);
        state.confirm(&confirmed(ActionKind::Like, "1"));
        state.receive(&liked_page(&["1"]));
        assert_eq!(liked(&state, "1"), (true, 1));
        assert!(!state.release(token));
        state.receive(&page(&["1"], None));
        assert_eq!(liked(&state, "1"), (false, 0));
    }

    fn conversation(state: &mut State) {
        let parent = Surface::Post {
            identifier: PostIdentifier(String::from("1")),
        };
        state.receive(&captured(parent.clone(), &["1", "2"], None));
        state.open(parent);
        state.set_viewer(String::from("a"));
    }

    fn reply(text: &str) -> Action {
        Action::Reply {
            identifier: PostIdentifier(String::from("1")),
            text: String::from(text),
        }
    }

    fn outgoing(state: &State) -> Vec<(String, Delivery)> {
        state
            .snapshot()
            .outgoing
            .into_iter()
            .map(|outgoing| match outgoing {
                Outgoing::Reply { entry, delivery } => (entry.0, delivery),
                Outgoing::Action {
                    post,
                    kind: _,
                    delivery,
                } => (post.0, delivery),
            })
            .collect()
    }

    #[test]
    fn a_sent_reply_shows_at_once_under_its_parent_as_sending() {
        let mut state = ready();
        conversation(&mut state);
        assert_eq!(state.act(reply("calm")), Begun::Queued);
        assert_eq!(identifiers(&state), ["1", "2", "draft-1"]);
        let draft = shown_post(&state, "draft-1");
        assert_eq!(draft.author.handle, "a");
        assert_eq!(
            draft.text,
            [Fragment::Text {
                text: String::from("calm")
            }]
        );
        assert_eq!(
            outgoing(&state),
            [(String::from("draft-1"), Delivery::Sending)]
        );
        state.receive(&captured(
            Surface::Post {
                identifier: PostIdentifier(String::from("1")),
            },
            &["1", "2"],
            None,
        ));
        assert_eq!(identifiers(&state), ["1", "2", "draft-1"]);
    }

    #[test]
    fn a_confirmed_reply_takes_the_place_of_the_sending_one_and_counts_once() {
        let mut state = ready();
        conversation(&mut state);
        state.act(reply("calm"));
        running(&mut state);
        let mut answer = crate::feed::tests::make_post("answer");
        answer.text = vec![Fragment::Text {
            text: String::from("calm"),
        }];
        let confirmation = Confirmation::Replied {
            parent: PostIdentifier(String::from("1")),
            reply: Box::new(answer),
        };
        assert!(state.confirm(&confirmation).is_some());
        assert!(state.confirm(&confirmation).is_none());
        assert_eq!(identifiers(&state), ["1", "2", "reply-answer"]);
        let parent = state
            .snapshot()
            .feed
            .entries
            .iter()
            .find_map(|entry| match entry {
                Entry::Post(post) if post.identifier.0 == "reply-answer" => {
                    post.line.as_ref().and_then(|line| line.parent.clone())
                }
                _ => None,
            });
        assert_eq!(parent, Some(EntryIdentifier(String::from("1"))));
        assert_eq!(shown_post(&state, "1").counts.replies, 1);
        assert!(state.snapshot().pending.is_empty());
        assert!(state.snapshot().outgoing.is_empty());
    }

    #[test]
    fn a_failed_reply_stays_marked_as_failed_with_a_notice_until_released() {
        let mut state = ready();
        conversation(&mut state);
        state.act(reply("calm"));
        let token = running(&mut state);
        assert!(state.abandon(token));
        assert_eq!(identifiers(&state), ["1", "2", "draft-1"]);
        assert_eq!(
            outgoing(&state),
            [(String::from("draft-1"), Delivery::Failed)]
        );
        assert_eq!(
            state.snapshot().notice.map(|notice| notice.text),
            Some(String::from("Could not send the reply"))
        );
        assert_eq!(shown_post(&state, "1").counts.replies, 0);
        assert!(state.release(token));
        assert_eq!(identifiers(&state), ["1", "2"]);
        assert!(state.snapshot().outgoing.is_empty());
    }

    #[test]
    fn the_home_refresh_waits_while_an_action_runs() {
        let mut state = ready();
        let generation = state.refresh_generation();
        assert!(state.can_refresh(generation, Instant::now()));
        state.act(like("1"));
        assert!(!state.can_refresh(generation, Instant::now()));
    }

    fn visited(state: &State) -> Vec<String> {
        state
            .history
            .visits()
            .iter()
            .map(|visit| visit.identifier.0.clone())
            .collect()
    }

    fn post_surface(identifier: &str) -> Surface {
        Surface::Post {
            identifier: PostIdentifier(identifier.into()),
        }
    }

    fn search_surface(query: &str) -> Surface {
        Surface::Search {
            query: query.into(),
            tab: basalt_model::SearchTab::Top,
        }
    }

    fn recording() -> (tempfile::TempDir, State) {
        let (folder, mut state) = saved(r#"{"theme":"dark"}"#);
        state.receive(&captured(Surface::default(), &["1", "2"], None));
        (folder, state)
    }

    #[test]
    fn opening_a_post_already_on_screen_records_it_at_once() {
        let (_folder, mut state) = recording();
        state.open(post_surface("2"));
        assert_eq!(visited(&state), ["visit-post-2"]);
        assert!(state.history.is_unsaved());
    }

    #[test]
    fn a_post_opened_before_its_page_arrives_is_recorded_when_the_page_lands() {
        let (_folder, mut state) = recording();
        state.open(post_surface("9"));
        assert!(visited(&state).is_empty());
        state.receive(&captured(post_surface("9"), &["9"], None));
        assert_eq!(visited(&state), ["visit-post-9"]);
    }

    #[test]
    fn nothing_is_recorded_while_history_is_paused() {
        let (_folder, mut state) = recording();
        state.open(post_surface("9"));
        state.set_history_paused(true).unwrap();
        state.receive(&captured(post_surface("9"), &["9"], None));
        state.open(post_surface("1"));
        state.open(search_surface("calm"));
        assert!(visited(&state).is_empty());
        assert!(state.preferences.current().is_history_paused);
        state.set_history_paused(false).unwrap();
        state.open(search_surface("calm"));
        assert_eq!(visited(&state), ["visit-search-calm"]);
    }

    #[test]
    fn nothing_is_recorded_while_the_history_plugin_is_off() {
        let (_folder, mut state) = recording();
        state
            .preferences
            .set_disabled_plugins(vec![String::from("history")])
            .unwrap();
        state.open(post_surface("1"));
        state.open(search_surface("calm"));
        assert!(visited(&state).is_empty());
        assert!(!state.record_article());
    }

    #[test]
    fn an_empty_search_or_a_feed_is_not_a_visit() {
        let (_folder, mut state) = recording();
        state.open(search_surface("   "));
        state.open(Surface::Bookmarks);
        state.open(following());
        assert!(visited(&state).is_empty());
    }

    #[test]
    fn the_history_surface_shows_visits_newest_first_and_filters_their_text() {
        let (_folder, mut state) = recording();
        state.open(post_surface("1"));
        state.open(search_surface("Rust"));
        state.open(post_surface("2"));
        state.open(Surface::History);
        assert_eq!(
            identifiers(&state),
            ["visit-post-2", "visit-search-rust", "visit-post-1"]
        );
        assert_eq!(state.snapshot().feed.status, FeedStatus::Ready);
        state.filter_history(String::from("rust"));
        assert_eq!(identifiers(&state), ["visit-search-rust"]);
        state.filter_history(String::new());
        assert_eq!(identifiers(&state).len(), 3);
    }

    #[test]
    fn the_history_surface_never_asks_the_page_for_more() {
        let (_folder, mut state) = recording();
        state.open(Surface::History);
        assert_eq!(state.begin_load_more(), None);
    }

    #[test]
    fn a_filtered_post_keeps_its_place_when_the_reader_reads_them_inline() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        state.receive(&page(&["1", "2", "3"], None));
        state.rules.set_hidden(vec![String::from("2")]);
        assert_eq!(identifiers(&state), ["1", "3"]);
        let mut filters = state.preferences.current().filters.clone();
        filters.is_shown_inline = true;
        state.set_filters(filters).expect("the filters are kept");
        assert_eq!(identifiers(&state), ["1", "2", "3"]);
        let snapshot = state.snapshot();
        assert!(matches!(
            &snapshot.feed.entries[1],
            Entry::Hidden(hidden)
                if hidden.reason == basalt_model::Reason::Hidden
                    && matches!(&*hidden.entry, Entry::Post(post) if post.identifier.0 == "2")
        ));
        assert_eq!(snapshot.feed.filtered.len(), 1);
    }

    fn page_of(entries: Vec<Entry>) -> Capture {
        Capture {
            surface: Surface::default(),
            header: None,
            profile_identifier: None,
            page: Page {
                focal_position: None,
                entries,
                is_placeholder: false,
                requested: None,
                top: None,
                bottom: None,
            },
            trends: Vec::new(),
        }
    }

    fn spoken(identifier: &str, language: &str) -> Entry {
        let mut entry = entry(identifier);
        if let Entry::Post(post) = &mut entry {
            post.post.language = Some(String::from(language));
        }
        entry
    }

    fn translating(state: &State) -> Vec<(String, TranslationPhase)> {
        state
            .snapshot()
            .translations
            .into_iter()
            .map(|translation| (translation.post.0, translation.phase))
            .collect()
    }

    #[test]
    fn a_post_in_another_language_is_translated_once_and_then_turned() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        state.receive(&page_of(vec![spoken("1", "Japanese")]));
        let post = PostIdentifier(String::from("1"));
        assert!(state.translate(post.clone()));
        assert_eq!(
            translating(&state),
            [(String::from("1"), TranslationPhase::Translating)]
        );
        state.finish_translation(&post, String::from("good morning"));
        assert_eq!(
            translating(&state),
            [(String::from("1"), TranslationPhase::Shown)]
        );
        assert!(!state.translate(post.clone()));
        assert_eq!(
            translating(&state),
            [(String::from("1"), TranslationPhase::Original)]
        );
    }

    #[test]
    fn a_post_in_the_reading_language_is_never_sent_to_be_translated() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        state.receive(&page_of(vec![spoken("1", "English")]));
        assert!(!state.translate(PostIdentifier(String::from("1"))));
        assert!(state.snapshot().translations.is_empty());
    }

    #[test]
    fn a_translation_that_did_not_arrive_says_so_on_its_post() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        state.receive(&page_of(vec![spoken("1", "Japanese")]));
        let post = PostIdentifier(String::from("1"));
        state.translate(post.clone());
        state.fail_translation(&post);
        assert_eq!(
            translating(&state),
            [(String::from("1"), TranslationPhase::Failed)]
        );
    }

    #[test]
    fn hidden_posts_still_show_in_history() {
        let (_folder, mut state) = recording();
        state.open(post_surface("1"));
        state.rules.set_hidden(vec![String::from("1")]);
        state.open(Surface::History);
        assert_eq!(identifiers(&state), ["visit-post-1"]);
        assert!(state.snapshot().feed.filtered.is_empty());
    }

    #[test]
    fn reading_an_open_post_records_it_as_an_article_with_its_length() {
        let (_folder, mut state) = recording();
        let surface = post_surface("focal");
        let mut capture = captured(surface.clone(), &["focal", "reply"], None);
        if let Entry::Post(post) = &mut capture.page.entries[1] {
            post.reply_to = Some(PostIdentifier("focal".into()));
        }
        state.open(surface);
        state.receive(&capture);
        assert!(state.record_article());
        assert_eq!(visited(&state), ["visit-post-focal"]);
        assert!(matches!(
            state.history.visits()[0].visit,
            Visit::Article { parts: 2, .. }
        ));
    }

    #[test]
    fn reading_is_not_recorded_without_an_open_post() {
        let (_folder, mut state) = recording();
        assert!(!state.record_article());
        assert!(visited(&state).is_empty());
    }

    #[test]
    fn clearing_history_also_drops_a_visit_still_waiting_for_its_page() {
        let (_folder, mut state) = recording();
        state.open(post_surface("1"));
        state.open(post_surface("9"));
        state.clear_history();
        state.receive(&captured(post_surface("9"), &["9"], None));
        assert!(visited(&state).is_empty());
    }

    fn dated(identifier: &str, minute: u32) -> Entry {
        let mut dated = entry(identifier);
        if let Entry::Post(post) = &mut dated {
            post.post.created_at = format!("2026-03-01T{:02}:{:02}:00Z", minute / 60, minute % 60);
            post.post.author.identifier = AuthorIdentifier(format!("author-{identifier}"));
            post.post.author.handle = format!("author{identifier}");
        }
        dated
    }

    fn home_page(surface: Surface, entries: Vec<Entry>) -> Capture {
        let mut capture = captured(surface, &[], None);
        capture.page.entries = entries;
        capture
    }

    fn recent(prefix: &str, count: u32, first_minute: u32) -> Vec<Entry> {
        (0..count)
            .map(|position| dated(&format!("{prefix}{position}"), first_minute - position))
            .collect()
    }

    fn returning() -> (tempfile::TempDir, State) {
        saved(r#"{"theme":"dark","caughtUpAt":"2026-03-01T00:00:00Z"}"#)
    }

    fn digest_identifiers(state: &State) -> Vec<String> {
        state
            .snapshot()
            .digest
            .map(|digest| {
                digest
                    .sections
                    .into_iter()
                    .flat_map(|section| section.entries)
                    .map(|entry| entry.identifier.0)
                    .collect()
            })
            .unwrap_or_default()
    }

    #[test]
    fn the_digest_is_offered_only_when_many_posts_arrived_since_the_last_visit() {
        let (_folder, mut state) = saved(r#"{"theme":"dark","caughtUpAt":"2026-03-01T01:00:00Z"}"#);
        let mut entries = recent("new", 19, 200);
        entries.extend(recent("old", 10, 60));
        state.receive(&home_page(Surface::default(), entries.clone()));
        assert_eq!(state.snapshot().missed, None);
        entries.insert(0, dated("latest", 300));
        state.receive(&home_page(Surface::default(), entries));
        assert_eq!(state.snapshot().missed, Some(20));
    }

    #[test]
    fn a_first_visit_has_missed_nothing() {
        let (_folder, mut state) = state();
        state.receive(&home_page(Surface::default(), recent("new", 30, 200)));
        assert_eq!(state.snapshot().missed, None);
        assert_eq!(state.open_digest(), Some(0));
    }

    #[test]
    fn both_home_tabs_count_once_toward_the_offer() {
        let (_folder, mut state) = returning();
        state.receive(&home_page(Surface::default(), recent("post", 15, 200)));
        state.receive(&home_page(following(), recent("post", 15, 200)));
        assert_eq!(state.snapshot().missed, None);
        state.receive(&home_page(following(), recent("other", 5, 100)));
        assert_eq!(state.snapshot().missed, Some(20));
    }

    #[test]
    fn a_disabled_digest_plugin_offers_and_opens_nothing() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","caughtUpAt":"2026-03-01T00:00:00Z","disabledPlugins":["digest"]}"#,
        );
        state.receive(&home_page(Surface::default(), recent("new", 30, 200)));
        assert_eq!(state.snapshot().missed, None);
        assert_eq!(state.open_digest(), None);
        assert!(state.snapshot().digest.is_none());
    }

    #[test]
    fn reading_during_a_visit_keeps_that_visits_digest_and_moves_the_next_one() {
        let (folder, mut state) = returning();
        state.receive(&home_page(Surface::default(), recent("new", 25, 200)));
        state.remember_position(&Surface::default(), vec![at("new0", 0)]);
        assert_eq!(state.snapshot().missed, Some(25));
        state.preferences.save_positions().unwrap();
        let mut reopened = State::new(Storage::single(folder.path().to_path_buf()));
        let mut entries = recent("next", 20, 400);
        entries.extend(recent("new", 25, 200));
        reopened.receive(&home_page(Surface::default(), entries));
        assert_eq!(reopened.snapshot().missed, Some(20));
    }

    #[test]
    fn an_open_digest_keeps_its_posts_until_its_rules_change() {
        let (_folder, mut state) = returning();
        state.receive(&home_page(Surface::default(), vec![dated("first", 100)]));
        assert_eq!(state.open_digest(), Some(1));
        let mut capture = home_page(Surface::default(), vec![dated("arrived", 200)]);
        capture.page.requested = Some(Cursor(String::from("top-after-")));
        state.receive(&capture);
        assert_eq!(digest_identifiers(&state), ["first"]);
        state
            .set_digest_rules(DigestRules {
                accounts: vec![String::from("@AuthorArrived")],
                ..DigestRules::default()
            })
            .unwrap();
        assert_eq!(digest_identifiers(&state), ["arrived", "first"]);
        assert_eq!(
            state.preferences.current().digest.accounts,
            ["authorarrived"]
        );
        state.close_digest();
        assert!(state.snapshot().digest.is_none());
    }

    #[test]
    fn hiding_a_post_removes_it_from_the_open_digest() {
        let (_folder, mut state) = returning();
        state.receive(&home_page(
            Surface::default(),
            vec![dated("kept", 100), dated("hidden", 90)],
        ));
        state.open_digest();
        state.set_hidden(String::from("hidden"), true).unwrap();
        assert_eq!(digest_identifiers(&state), ["kept"]);
    }

    #[test]
    fn returning_home_after_marking_all_as_seen_lands_on_the_newest_post() {
        let (_folder, mut state) = returning();
        state.receive(&home_page(Surface::default(), recent("mine", 25, 200)));
        state.remember_position(&Surface::default(), vec![at("mine10", 0)]);
        state.mark_digest_seen().unwrap();
        state.open(Surface::Bookmarks);
        state.open(Surface::default());
        assert_eq!(state.snapshot().restore_position, Some(at("mine0", 0)));
    }

    #[test]
    fn marking_all_as_seen_moves_the_reading_position_and_the_next_visit() {
        let (folder, mut state) = returning();
        state.receive(&home_page(Surface::default(), recent("mine", 25, 200)));
        state.receive(&home_page(following(), recent("theirs", 25, 300)));
        state.open_digest();
        state.mark_digest_seen().unwrap();
        let snapshot = state.snapshot();
        assert_eq!(snapshot.missed, None);
        assert!(snapshot.digest.is_none());
        let preferences = state.preferences.current();
        assert_eq!(
            preferences.for_you_reading.seen,
            Some(EntryIdentifier("mine0".into()))
        );
        assert_eq!(preferences.following_reading.positions, [at("theirs0", 0)]);
        let reopened = State::new(Storage::single(folder.path().to_path_buf()));
        assert_eq!(
            reopened.preferences.current().caught_up_at.as_deref(),
            Some("2026-03-01T05:00:00Z")
        );
        assert_eq!(
            reopened.preferences.current().for_you_reading.positions,
            [at("mine0", 0)]
        );
    }

    fn author_card(handle: &str, followers: u32) -> Portrait {
        Portrait {
            identifier: AuthorIdentifier(format!("{handle}-identifier")),
            name: String::from(handle),
            handle: String::from(handle),
            avatar: None,
            banner: None,
            is_verified: false,
            bio: vec![Fragment::Text {
                text: String::from("slow software"),
            }],
            location: Some(String::from("Lisbon")),
            followers: Some(followers),
            following: Some(3),
            is_following_reader: Some(false),
        }
    }

    #[test]
    fn author_cards_answer_portraits_until_the_reader_signs_out() {
        let mut state = ready();
        let generation = state.capture_generation().unwrap();
        state.remember_portraits(generation, vec![author_card("mara", 42)]);
        assert_eq!(state.portrait("MARA"), Some(author_card("mara", 42)));
        state.choose(Session::SignedOut);
        assert_eq!(state.portrait("mara"), None);
    }

    #[test]
    fn author_cards_read_before_sign_out_are_not_remembered_after_it() {
        let mut state = ready();
        let generation = state.capture_generation().unwrap();
        state.choose(Session::SignedOut);
        state.choose(Session::SignedIn);
        state.remember_portraits(generation, vec![author_card("mara", 42)]);
        assert_eq!(state.portrait("mara"), None);
    }

    #[test]
    fn a_visited_profile_keeps_its_banner_on_the_author_cards_that_follow() {
        let mut state = ready();
        let mut header = captured(profile("mara", ProfileTab::Posts), &[], None);
        let Header::Profile(mut visited) = profile_header("mara-identifier", "mara") else {
            unreachable!("the helper builds a profile header")
        };
        visited.banner = Some(String::from("https://example.org/mara-banner.jpg"));
        header.header = Some(Header::Profile(visited));
        state.receive(&header);
        let generation = state.capture_generation().unwrap();
        state.remember_portraits(generation, vec![author_card("mara", 50)]);
        let portrait = state.portrait("mara").expect("mara is known");
        assert_eq!(
            portrait.banner.as_deref(),
            Some("https://example.org/mara-banner.jpg")
        );
        assert_eq!(portrait.followers, Some(50));
    }

    #[test]
    fn an_unreachable_site_pauses_refreshing_and_loading_more() {
        let mut state = ready();
        assert!(state.set_connection(Connection::Offline));
        assert!(!state.set_connection(Connection::Offline));
        assert_eq!(state.snapshot().connection, Connection::Offline);
        assert_eq!(state.begin_load_more(), None);
        assert!(!state.can_refresh(state.refresh_generation(), Instant::now()));
    }

    #[test]
    fn a_page_from_the_site_proves_the_network_came_back() {
        let mut state = ready();
        state.set_connection(Connection::Offline);
        state.receive(&page(&["2"], Some("bottom-after-1")));
        assert_eq!(state.connection(), Connection::Online);
        assert!(state.begin_load_more().is_some());
    }

    #[test]
    fn trying_again_reconnects_once_and_gives_up_back_to_offline() {
        let mut state = ready();
        assert!(!state.try_again());
        state.set_connection(Connection::Offline);
        assert!(state.try_again());
        assert_eq!(state.connection(), Connection::Reconnecting);
        assert!(!state.try_again());
        assert!(state.give_up_reconnecting());
        assert_eq!(state.connection(), Connection::Offline);
        assert!(!state.give_up_reconnecting());
    }

    #[test]
    fn a_wish_that_waits_out_an_outage_is_kept_and_sent_when_the_site_returns() {
        let mut state = ready();
        assert_eq!(state.act(like("1")), Begun::Queued);
        let token = running(&mut state);
        state.set_connection(Connection::Offline);
        assert!(state.abandon(token));
        assert_eq!(liked(&state, "1"), (true, 1));
        assert_eq!(outgoing(&state), [(String::from("1"), Delivery::Waiting)]);
        assert_eq!(state.snapshot().notice, None);
        state.set_connection(Connection::Online);
        assert_eq!(
            state.next_action(),
            Step::Run {
                token,
                action: like("1")
            }
        );
        assert_eq!(outgoing(&state), [(String::from("1"), Delivery::Sending)]);
    }

    #[test]
    fn a_resumed_feed_says_when_it_was_saved_until_a_live_page_arrives() {
        let (_folder, mut state) = saved(r#"{"theme":"dark"}"#);
        let saved_at = SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000);
        state.resume(HomeTab::ForYou, vec![entry("first")], Some(saved_at));
        assert_eq!(state.snapshot().saved_at, Some(1_700_000_000));
        for _ in 0..STEADY {
            state.observe(Location::Timeline);
        }
        state.receive(&page(&["first"], None));
        assert!(state.snapshot().saved_at.unwrap() > 1_700_000_000);
    }

    #[test]
    fn a_feed_that_was_never_loaded_says_nothing_about_when_it_was_saved() {
        let mut state = ready();
        state.open(Surface::Bookmarks);
        assert_eq!(state.snapshot().saved_at, None);
    }

    #[test]
    fn the_unread_notification_count_clears_when_the_reader_opens_notifications() {
        let mut state = ready();
        assert!(state.set_unread_notifications(3));
        assert!(!state.set_unread_notifications(3));
        assert_eq!(state.snapshot().unread_notifications, 3);
        state.open(Surface::notifications(basalt_model::NotificationsTab::All));
        assert_eq!(state.snapshot().unread_notifications, 0);
    }

    const RETURNED: &str = r#"{"theme":"dark","caughtUpAt":"2026-03-01T01:00:00Z"}"#;

    #[test]
    fn the_card_marks_where_the_posts_from_before_the_visit_begin() {
        let (_folder, mut state) = saved(RETURNED);
        state.receive(&home_page(
            Surface::default(),
            vec![dated("new", 120), dated("old", 30)],
        ));
        let caught_up = state.snapshot().caught_up.expect("the boundary is known");
        assert_eq!(caught_up.entry.0, "old");
        assert_eq!(caught_up.tab, HomeTab::ForYou);
        assert_eq!(caught_up.since, "2026-03-01T01:00:00Z");
    }

    #[test]
    fn no_card_is_marked_when_nothing_arrived_since_the_last_visit() {
        let (_folder, mut state) = saved(RETURNED);
        state.receive(&home_page(
            Surface::default(),
            vec![dated("old", 30), dated("older", 20)],
        ));
        assert!(state.snapshot().caught_up.is_none());
    }

    #[test]
    fn no_card_is_marked_before_the_reader_has_ever_visited() {
        let (_folder, mut state) = state();
        state.receive(&home_page(
            Surface::default(),
            vec![dated("new", 120), dated("old", 30)],
        ));
        assert!(state.snapshot().caught_up.is_none());
    }

    #[test]
    fn the_left_off_divider_gives_way_to_the_card_on_the_same_post() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","caughtUpAt":"2026-03-01T01:00:00Z","forYouReading":{"seen":"old"}}"#,
        );
        state.receive(&home_page(
            Surface::default(),
            vec![dated("new", 120), dated("old", 30)],
        ));
        let snapshot = state.snapshot();
        assert_eq!(snapshot.caught_up.unwrap().entry.0, "old");
        assert!(snapshot.left_off.is_none());
    }

    #[test]
    fn the_divider_and_the_card_can_mark_two_different_posts() {
        let (_folder, mut state) = saved(
            r#"{"theme":"dark","caughtUpAt":"2026-03-01T01:00:00Z","forYouReading":{"seen":"new"}}"#,
        );
        state.receive(&home_page(
            Surface::default(),
            vec![dated("newest", 180), dated("new", 120), dated("old", 30)],
        ));
        let snapshot = state.snapshot();
        assert_eq!(snapshot.left_off.unwrap().0, "new");
        assert_eq!(snapshot.caught_up.unwrap().entry.0, "old");
    }

    #[test]
    fn the_posts_the_reader_had_on_screen_count_as_read_today() {
        let (_folder, mut state) = saved(RETURNED);
        state.receive(&home_page(
            Surface::default(),
            vec![dated("new", 120), dated("old", 30)],
        ));
        state.remember_position(&Surface::default(), vec![at("new", 0), at("old", -40)]);
        state.remember_position(&Surface::default(), vec![at("old", 0)]);
        let counters = state.snapshot().caught_up.unwrap().counters;
        assert_eq!(counters.posts_read, 2);
    }

    #[test]
    fn a_bookmark_that_went_through_counts_as_saved_today() {
        let (_folder, mut state) = saved(RETURNED);
        state.receive(&home_page(
            Surface::default(),
            vec![dated("new", 120), dated("old", 30)],
        ));
        state.confirm(&confirmed(ActionKind::Bookmark, "new"));
        state.confirm(&confirmed(ActionKind::Like, "new"));
        let counters = state.snapshot().caught_up.unwrap().counters;
        assert_eq!(counters.saved, 1);
    }

    #[test]
    fn what_the_filters_hid_today_counts_on_the_card() {
        let (_folder, mut state) = saved(RETURNED);
        let mut promoted = dated("promoted", 180);
        if let Entry::Post(post) = &mut promoted {
            post.is_promoted = true;
        }
        state.receive(&home_page(
            Surface::default(),
            vec![promoted, dated("new", 120), dated("old", 30)],
        ));
        let counters = state.snapshot().caught_up.unwrap().counters;
        assert_eq!(counters.filtered, 1);
    }

    fn bookmarked(identifiers: &[&str], requested: Option<&str>, bottom: Option<&str>) -> Capture {
        let mut capture = captured(Surface::Bookmarks, identifiers, requested);
        capture.page.bottom = bottom.map(|value| Cursor(value.to_string()));
        for entry in &mut capture.page.entries {
            if let Entry::Post(post) = entry {
                post.post.is_bookmarked = true;
            }
        }
        capture
    }

    fn opened_bookmarks() -> State {
        let mut state = ready();
        state.open(Surface::Bookmarks);
        state
    }

    #[test]
    fn the_number_of_saved_posts_is_unknown_while_the_collection_has_a_page_left() {
        let mut state = opened_bookmarks();
        state.receive(&bookmarked(&["first", "second"], None, Some("more")));
        assert_eq!(state.snapshot().saved_posts, None);
    }

    #[test]
    fn the_number_of_saved_posts_is_known_once_the_last_page_has_no_cursor() {
        let mut state = opened_bookmarks();
        state.receive(&bookmarked(&["first", "second"], None, None));
        assert_eq!(state.snapshot().saved_posts, Some(2));
    }

    #[test]
    fn the_number_of_saved_posts_counts_every_page_the_collection_sent() {
        let mut state = opened_bookmarks();
        state.receive(&bookmarked(&["first", "second"], None, Some("more")));
        state.receive(&bookmarked(&["third"], Some("more"), None));
        assert_eq!(state.snapshot().saved_posts, Some(3));
    }

    #[test]
    fn a_page_that_brings_no_further_post_ends_the_collection() {
        let mut state = opened_bookmarks();
        state.receive(&bookmarked(&["first"], None, Some("more")));
        assert_eq!(state.snapshot().saved_posts, None);
        state.receive(&bookmarked(&["first"], Some("more"), Some("more-again")));
        assert_eq!(state.snapshot().saved_posts, Some(1));
    }

    #[test]
    fn removing_a_bookmark_leaves_the_number_of_saved_posts_exact() {
        let mut state = opened_bookmarks();
        state.receive(&bookmarked(&["first", "second", "third"], None, None));
        state.act(Action::RemoveBookmark {
            identifier: PostIdentifier(String::from("second")),
        });
        assert_eq!(state.snapshot().saved_posts, Some(2));
    }

    #[test]
    fn saving_a_post_again_raises_the_number_of_saved_posts_back() {
        let mut state = opened_bookmarks();
        state.receive(&bookmarked(&["first", "second"], None, None));
        state.act(Action::RemoveBookmark {
            identifier: PostIdentifier(String::from("second")),
        });
        state.act(Action::Bookmark {
            identifier: PostIdentifier(String::from("second")),
        });
        assert_eq!(state.snapshot().saved_posts, Some(2));
    }

    #[test]
    fn the_number_of_saved_posts_is_unknown_while_no_bookmark_has_been_read() {
        let state = ready();
        assert_eq!(state.snapshot().saved_posts, None);
    }
}
