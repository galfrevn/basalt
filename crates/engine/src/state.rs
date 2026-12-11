use std::iter;
use std::path::PathBuf;

use basalt_model::{Feed, FeedStatus, Location, Page, PostIdentifier, Session, Snapshot};

use crate::feed::{Arrival, Store};
use crate::filter::Rules;
use crate::preferences::PreferencesFile;
use crate::session::Watch;

pub struct State {
    session: Session,
    status: FeedStatus,
    store: Store,
    watch: Watch,
    generation: u64,
    pub rules: Rules,
    pub preferences: PreferencesFile,
}

impl State {
    pub fn new(storage: PathBuf) -> Self {
        Self {
            session: Session::Starting,
            status: FeedStatus::Loading,
            store: Store::new(),
            watch: Watch::default(),
            generation: 0,
            rules: Rules::new(),
            preferences: PreferencesFile::open(storage),
        }
    }

    pub fn session(&self) -> Session {
        self.session
    }

    pub fn choose(&mut self, session: Session) {
        self.watch.restart();
        self.session = session;
    }

    pub fn observe(&mut self, location: Location) -> bool {
        let next = self.watch.observe(self.session, location);
        if next == self.session {
            return false;
        }
        if next == Session::SignedOut && location == Location::SignIn {
            self.store = Store::new();
            self.status = FeedStatus::Loading;
        }
        self.session = next;
        true
    }

    pub fn receive(&mut self, page: &Page) -> Arrival {
        let arrival = self.store.receive(page);
        if matches!(arrival, Arrival::Replace | Arrival::Append) {
            self.status = FeedStatus::Ready;
        }
        self.session = Session::SignedIn;
        arrival
    }

    pub fn begin_load_more(&mut self) -> Option<u64> {
        if self.status != FeedStatus::Ready {
            return None;
        }
        self.status = FeedStatus::LoadingMore;
        self.generation += 1;
        Some(self.generation)
    }

    pub fn is_loading_more(&self, generation: u64) -> bool {
        self.generation == generation && self.status == FeedStatus::LoadingMore
    }

    pub fn settle(&mut self, generation: u64) -> bool {
        let is_waiting = self.is_loading_more(generation);
        if is_waiting {
            self.status = FeedStatus::Ready;
        }
        is_waiting
    }

    pub fn snapshot(&self) -> Snapshot {
        let mut entries = Vec::new();
        let mut filtered = Vec::new();
        for entry in self.store.entries() {
            match self.rules.apply(entry) {
                Some(hidden) => filtered.push(hidden),
                None => entries.push(entry.clone()),
            }
        }
        Snapshot {
            session: self.session,
            feed: Feed {
                status: self.status,
                entries,
                filtered,
            },
            preferences: self.preferences.current().clone(),
        }
    }

    pub fn permalink(&self, post: &PostIdentifier) -> Option<String> {
        self.store
            .entries()
            .iter()
            .flat_map(|entry| iter::once(&entry.post).chain(entry.post.quote.as_deref()))
            .find(|candidate| &candidate.identifier == post)
            .map(|found| found.permalink.clone())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::session::{ABANDONED, STEADY};
    use basalt_model::{
        Author, AuthorIdentifier, Counts, Cursor, Entry, EntryIdentifier, Fragment, Post,
    };

    fn state() -> State {
        State::new(std::env::temp_dir().join("basalt-state-never-written"))
    }

    fn entry(identifier: &str) -> Entry {
        Entry {
            identifier: EntryIdentifier(identifier.to_string()),
            post: Post {
                identifier: PostIdentifier(identifier.to_string()),
                author: Author {
                    identifier: AuthorIdentifier(String::from("author")),
                    name: String::from("Author"),
                    handle: String::from("author"),
                    avatar: None,
                    is_verified: false,
                },
                created_at: String::new(),
                text: vec![Fragment::Text {
                    text: String::new(),
                }],
                media: vec![],
                counts: Counts::default(),
                quote: None,
                permalink: String::new(),
            },
            reposted_by: None,
            is_promoted: false,
        }
    }

    fn page(identifiers: &[&str], requested: Option<&str>) -> Page {
        Page {
            entries: identifiers.iter().map(|value| entry(value)).collect(),
            requested: requested.map(|value| Cursor(value.to_string())),
            top: Some(Cursor(format!("top-after-{}", identifiers.join("-")))),
            bottom: Some(Cursor(format!("bottom-after-{}", identifiers.join("-")))),
        }
    }

    fn ready() -> State {
        let mut state = state();
        state.receive(&page(&["1"], None));
        state
    }

    fn status(state: &State) -> FeedStatus {
        state.snapshot().feed.status
    }

    #[test]
    fn the_first_page_makes_the_feed_ready_and_the_session_signed_in() {
        let mut state = state();
        state.receive(&page(&["1"], None));
        let snapshot = state.snapshot();
        assert_eq!(snapshot.session, Session::SignedIn);
        assert_eq!(snapshot.feed.status, FeedStatus::Ready);
        assert_eq!(snapshot.feed.entries.len(), 1);
    }

    #[test]
    fn load_more_waits_for_the_first_page() {
        let mut state = state();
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
        let identifiers: Vec<_> = state
            .snapshot()
            .feed
            .entries
            .into_iter()
            .map(|entry| entry.identifier.0)
            .collect();
        assert_eq!(identifiers, ["0", "1"]);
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
    fn the_sign_in_page_signing_out_forgets_the_feed() {
        let mut state = ready();
        for _ in 0..STEADY {
            state.observe(Location::SignIn);
        }
        let snapshot = state.snapshot();
        assert_eq!(snapshot.session, Session::SignedOut);
        assert_eq!(snapshot.feed.status, FeedStatus::Loading);
        assert!(snapshot.feed.entries.is_empty());
    }

    #[test]
    fn a_page_that_wanders_off_keeps_the_feed_for_when_it_returns() {
        let mut state = ready();
        for _ in 0..ABANDONED {
            state.observe(Location::Elsewhere);
        }
        let snapshot = state.snapshot();
        assert_eq!(snapshot.session, Session::SignedOut);
        assert_eq!(snapshot.feed.status, FeedStatus::Ready);
        assert_eq!(snapshot.feed.entries.len(), 1);
    }

    #[test]
    fn observing_reports_only_real_changes() {
        let mut state = state();
        assert!(!state.observe(Location::SignIn));
        assert!(!state.observe(Location::SignIn));
        assert!(state.observe(Location::SignIn));
        assert!(!state.observe(Location::SignIn));
    }

    #[test]
    fn choosing_to_sign_in_is_not_undone_by_the_page_before_it_navigates() {
        let mut state = state();
        for _ in 0..STEADY {
            state.observe(Location::Timeline);
        }
        state.choose(Session::SigningIn);
        assert!(!state.observe(Location::Timeline));
        assert_eq!(state.session(), Session::SigningIn);
    }
}
