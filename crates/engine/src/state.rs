use std::iter;
use std::path::PathBuf;

use basalt_model::{
    Capture, Entry, Feed, FeedStatus, Location, Page, PostIdentifier, Session, Snapshot, Surface,
    Trend,
};

use crate::feed::{Arrival, Cache};
use crate::filter::Rules;
use crate::preferences::PreferencesFile;
use crate::session::Watch;

pub struct State {
    session: Session,
    feeds: Cache,
    trends: Vec<Trend>,
    watch: Watch,
    generation: u64,
    viewer: Option<String>,
    pub rules: Rules,
    pub preferences: PreferencesFile,
}

impl State {
    pub fn new(storage: PathBuf) -> Self {
        Self {
            session: Session::Starting,
            feeds: Cache::new(Surface::default()),
            trends: Vec::new(),
            watch: Watch::default(),
            generation: 0,
            viewer: None,
            rules: Rules::new(),
            preferences: PreferencesFile::open(storage),
        }
    }

    pub fn session(&self) -> Session {
        self.session
    }

    pub fn set_viewer(&mut self, viewer: String) {
        self.viewer = Some(viewer);
    }

    pub fn surface(&self) -> &Surface {
        &self.feeds.current().surface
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
            self.feeds = Cache::new(self.surface().clone());
        }
        self.session = next;
        true
    }

    pub fn open(&mut self, surface: Surface) {
        self.feeds.open(surface);
    }

    pub fn receive(&mut self, capture: &Capture) -> Arrival {
        self.session = Session::SignedIn;
        if !capture.trends.is_empty() {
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
        self.feeds
            .receive(surface, &capture.page, capture.header.as_ref())
    }

    pub fn give_up_opening(&mut self, surface: &Surface) -> bool {
        let current = self.feeds.current_mut();
        let is_waiting = &current.surface == surface && current.status == FeedStatus::Loading;
        if is_waiting {
            current.status = FeedStatus::Ready;
        }
        is_waiting
    }

    pub fn begin_load_more(&mut self) -> Option<u64> {
        let current = self.feeds.current_mut();
        if current.status != FeedStatus::Ready {
            return None;
        }
        current.status = FeedStatus::LoadingMore;
        self.generation += 1;
        Some(self.generation)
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

    pub fn snapshot(&self) -> Snapshot {
        let current = self.feeds.current();
        let mut entries = Vec::new();
        let mut filtered = Vec::new();
        for entry in current.store.entries() {
            match self.rules.apply(entry) {
                Some(hidden) => filtered.push(hidden),
                None => entries.push(entry.clone()),
            }
        }
        Snapshot {
            session: self.session,
            surface: current.surface.clone(),
            header: self.feeds.header().cloned(),
            viewer: self.viewer.clone(),
            feed: Feed {
                status: current.status,
                entries,
                filtered,
            },
            preferences: self.preferences.current().clone(),
            trends: self.trends.clone(),
        }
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
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::session::{ABANDONED, STEADY};
    use basalt_model::{
        Author, AuthorIdentifier, Counts, Cursor, Entry, EntryIdentifier, Fragment, Header,
        HomeTab, Page, Post, PostEntry, Profile, ProfileTab,
    };

    fn state() -> State {
        State::new(std::env::temp_dir().join("basalt-state-never-written"))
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
            is_verified: false,
            is_protected: false,
            is_followed_by_reader: None,
            is_following_reader: None,
        })
    }

    fn entry(identifier: &str) -> Entry {
        Entry::Post(PostEntry {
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
                entries: identifiers.iter().map(|value| entry(value)).collect(),
                is_placeholder: false,
                requested: requested.map(|value| Cursor(value.to_string())),
                top: Some(Cursor(format!("top-after-{}", identifiers.join("-")))),
                bottom: Some(Cursor(format!("bottom-after-{}", identifiers.join("-")))),
            },
            trends: Vec::new(),
        }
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
        let mut state = state();
        state.receive(&page(&["1"], None));
        state
    }

    fn status(state: &State) -> FeedStatus {
        state.snapshot().feed.status
    }

    #[test]
    fn a_captured_header_appears_only_on_its_surface() {
        let mut state = state();
        let mut capture = captured(following(), &["1"], None);
        capture.header = Some(list_header("first"));
        state.receive(&capture);
        assert_eq!(state.snapshot().header, None);
        state.open(following());
        assert_eq!(state.snapshot().header, Some(list_header("first")));
    }

    #[test]
    fn a_later_page_without_a_header_keeps_the_previous_header() {
        let mut state = state();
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
        let mut state = state();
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
        let mut state = state();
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
        let mut state = state();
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
        let mut state = state();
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
        let mut state = state();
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
        let mut state = state();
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
        for _ in 0..STEADY {
            state.observe(Location::SignIn);
        }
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
                query: String::from("#slowweb"),
            }],
        };
        assert_eq!(state.receive(&capture), Arrival::Ignored);
        assert_eq!(state.snapshot().trends, capture.trends);
        assert_eq!(identifiers(&state), ["1"]);
        assert_eq!(state.snapshot().surface, Surface::default());
    }
}
