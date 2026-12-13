use basalt_model::{
    Entry, EntryIdentifier, FeedStatus, Header, NotificationsTab, Page, Position, Post, PostEntry,
    PostIdentifier, Profile, Surface,
};
use std::collections::HashSet;
use std::time::SystemTime;

use super::store::{Arrival, Store, is_empty};
use crate::action::each_post;

pub const CAPACITY: usize = 8;
const KEPT: usize = 4;

pub struct Slot {
    pub surface: Surface,
    pub status: FeedStatus,
    pub store: Store,
    pub header: Option<Header>,
    pub updated_at: Option<SystemTime>,
    pub has_conversation: bool,
    pub collapsed: HashSet<PostIdentifier>,
    pub positions: Vec<Position>,
    pub restore: Option<Position>,
}

impl Slot {
    fn new(surface: Surface) -> Self {
        let store = match surface {
            Surface::Home { .. } => Store::merging(),
            _ => Store::new(),
        };
        Self {
            surface,
            status: FeedStatus::Loading,
            store,
            header: None,
            updated_at: None,
            has_conversation: false,
            collapsed: HashSet::new(),
            positions: Vec::new(),
            restore: None,
        }
    }

    fn receive(&mut self, page: &Page) -> Arrival {
        let arrival = self.store.receive(page);
        if !matches!(arrival, Arrival::Ignored) {
            self.updated_at = Some(SystemTime::now());
            if !page.is_placeholder && matches!(self.surface, Surface::Post { .. }) {
                self.has_conversation = true;
            }
        }
        if matches!(arrival, Arrival::Replace | Arrival::Merge | Arrival::Append) {
            self.status = FeedStatus::Ready;
        }
        if arrival == Arrival::Replace && !page.is_placeholder {
            self.restore = None;
        }
        arrival
    }
}

pub struct Cache {
    slots: Vec<Slot>,
    profiles: Vec<(String, Header)>,
    kept: Vec<Surface>,
}

impl Cache {
    pub fn new(current: Surface) -> Self {
        Self {
            slots: vec![Slot::new(normalize(current))],
            profiles: Vec::new(),
            kept: Vec::new(),
        }
    }

    pub fn emptied(&self) -> Self {
        Self {
            kept: self.kept.clone(),
            ..Self::new(self.current().surface.clone())
        }
    }

    pub fn keep(&mut self, surfaces: Vec<Surface>) {
        self.kept.clear();
        for surface in surfaces.into_iter().map(normalize) {
            if self.kept.len() < KEPT && !self.kept.contains(&surface) {
                self.kept.push(surface);
            }
        }
    }

    pub fn is_kept(&self, surface: &Surface) -> bool {
        let surface = normalize(surface.clone());
        self.kept.iter().any(|kept| is_same_page(kept, &surface))
    }

    pub fn kept(&self) -> impl Iterator<Item = &Slot> {
        self.kept.iter().filter_map(|surface| {
            let position = self.position(surface)?;
            let slot = &self.slots[position];
            (position > 0 && slot.updated_at.is_some()).then_some(slot)
        })
    }

    pub fn current(&self) -> &Slot {
        &self.slots[0]
    }

    pub fn home(&self) -> Option<&Slot> {
        self.slots
            .iter()
            .find(|slot| matches!(slot.surface, Surface::Home { .. }))
    }

    pub fn current_mut(&mut self) -> &mut Slot {
        &mut self.slots[0]
    }

    pub fn get(&self, surface: &Surface) -> Option<&Slot> {
        let position = self.position(surface)?;
        self.slots.get(position)
    }

    pub fn get_mut(&mut self, surface: &Surface) -> Option<&mut Slot> {
        let position = self.position(&normalize(surface.clone()))?;
        self.slots.get_mut(position)
    }

    pub fn slots_mut(&mut self) -> impl Iterator<Item = &mut Slot> {
        self.slots.iter_mut()
    }

    pub fn open(&mut self, surface: Surface) {
        let surface = normalize(surface);
        let mut slot = match self.position(&surface) {
            Some(position) => self.slots.remove(position),
            None => Slot::new(surface.clone()),
        };
        slot.surface = surface;
        self.slots.insert(0, slot);
        for other in self.slots.iter_mut().skip(1) {
            if other.status == FeedStatus::LoadingMore {
                other.status = FeedStatus::Ready;
            }
        }
        self.evict();
    }

    pub fn restore(&mut self, surface: Surface, entries: Vec<Entry>, saved_at: Option<SystemTime>) {
        let position = self.place(surface);
        let slot = &mut self.slots[position];
        slot.store.receive(&Page {
            entries,
            ..Page::default()
        });
        slot.status = FeedStatus::Cached;
        slot.updated_at = saved_at;
    }

    pub fn receive(&mut self, surface: Surface, page: &Page, header: Option<&Header>) -> Arrival {
        let position = self.place(surface);
        let slot = &mut self.slots[position];
        let is_header_only = header.is_some() && page.requested.is_none() && is_empty(page);
        let arrival = if is_header_only {
            Arrival::Ignored
        } else {
            slot.receive(page)
        };
        if (!matches!(arrival, Arrival::Ignored) || is_header_only)
            && let Some(header) = header
        {
            slot.header = Some(header.clone());
        }
        if (!matches!(arrival, Arrival::Ignored) || is_header_only)
            && let Some(Header::Profile(profile)) = header
            && matches!(&slot.surface, Surface::Profile { handle, .. } if handle == &profile.handle.to_lowercase())
        {
            let handle = profile.handle.to_lowercase();
            self.profiles.retain(|(existing, _)| existing != &handle);
            self.profiles
                .insert(0, (handle, Header::Profile(profile.clone())));
            self.profiles.truncate(CAPACITY);
        }
        arrival
    }

    pub fn header_of<'a>(&'a self, slot: &'a Slot) -> Option<&'a Header> {
        match &slot.surface {
            Surface::Profile { handle, .. } => self
                .profiles
                .iter()
                .find(|(key, _)| key == handle)
                .map(|(_, header)| header),
            _ => slot.header.as_ref(),
        }
    }

    pub fn header(&self) -> Option<&Header> {
        self.header_of(self.current())
    }

    pub fn profile_handle(&self, identifier: &basalt_model::AuthorIdentifier) -> Option<&str> {
        self.profiles
            .iter()
            .find_map(|(handle, header)| match header {
                Header::Profile(profile) if &profile.identifier == identifier => {
                    Some(handle.as_str())
                }
                _ => None,
            })
    }

    pub fn profiles(&self) -> impl Iterator<Item = &Profile> {
        self.profiles.iter().filter_map(|(_, header)| match header {
            Header::Profile(profile) => Some(profile),
            Header::List(_) => None,
        })
    }

    pub fn entries(&self) -> impl Iterator<Item = &Entry> {
        self.slots.iter().flat_map(|slot| slot.store.entries())
    }

    pub fn each_post(&mut self, mut visit: impl FnMut(&mut Post)) {
        for slot in &mut self.slots {
            for entry in slot.store.entries_mut() {
                each_post(entry, &mut visit);
            }
        }
    }

    pub fn insert_reply(&mut self, parent: &PostIdentifier, reply: &Post) {
        let entry = Entry::Post(PostEntry {
            reply_to: Some(parent.clone()),
            identifier: EntryIdentifier(format!("reply-{}", reply.identifier.0)),
            post: reply.clone(),
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        });
        for slot in &mut self.slots {
            if matches!(slot.surface, Surface::Post { .. }) {
                slot.store.insert_after(parent, entry.clone());
            }
        }
    }

    fn place(&mut self, surface: Surface) -> usize {
        let surface = normalize(surface);
        if let Some(position) = self.position(&surface) {
            return position;
        }
        self.slots.insert(1, Slot::new(surface.clone()));
        self.evict();
        self.position(&surface).unwrap_or(1)
    }

    fn evict(&mut self) {
        while self.slots.len() > CAPACITY {
            let Some(oldest) = self
                .slots
                .iter()
                .enumerate()
                .skip(1)
                .rev()
                .find(|(_, slot)| {
                    !matches!(slot.surface, Surface::Home { .. })
                        && !self
                            .kept
                            .iter()
                            .any(|kept| is_same_page(kept, &slot.surface))
                })
                .map(|(position, _)| position)
            else {
                return;
            };
            self.slots.remove(oldest);
        }
    }

    fn position(&self, surface: &Surface) -> Option<usize> {
        self.slots
            .iter()
            .position(|slot| is_same_page(&slot.surface, surface))
    }
}

fn normalize(surface: Surface) -> Surface {
    match surface {
        Surface::Profile { handle, tab } => Surface::Profile {
            handle: handle.to_lowercase(),
            tab,
        },
        Surface::Notifications {
            tab: NotificationsTab::All,
            ..
        } => Surface::notifications(NotificationsTab::All),
        other => other,
    }
}

fn is_same_page(first: &Surface, second: &Surface) -> bool {
    match (first, second) {
        (Surface::Notifications { tab: first, .. }, Surface::Notifications { tab: second, .. }) => {
            first == second
        }
        _ => first == second,
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::{AuthorIdentifier, Cursor, HomeTab, Profile, ProfileTab};

    use super::*;
    use crate::feed::store::tests::{make_entry, make_post};

    fn post(identifier: &str) -> Surface {
        Surface::Post {
            identifier: PostIdentifier(identifier.to_string()),
        }
    }

    fn profile(handle: &str, tab: ProfileTab) -> Surface {
        Surface::Profile {
            handle: handle.to_string(),
            tab,
        }
    }

    fn profile_header(handle: &str) -> Header {
        Header::Profile(Profile {
            identifier: AuthorIdentifier(format!("{handle}-identifier")),
            name: handle.to_string(),
            permalink: String::new(),
            handle: handle.to_string(),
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

    fn page(identifier: &str) -> Page {
        Page {
            focal_position: None,
            entries: vec![make_entry(identifier)],
            is_placeholder: false,
            requested: None,
            top: None,
            bottom: Some(Cursor(format!("bottom-{identifier}"))),
        }
    }

    fn surfaces(cache: &Cache) -> Vec<Surface> {
        cache
            .slots
            .iter()
            .map(|slot| slot.surface.clone())
            .collect()
    }

    #[test]
    fn a_page_for_another_surface_is_kept_without_becoming_current() {
        let mut cache = Cache::new(Surface::default());
        cache.receive(
            Surface::Home {
                tab: HomeTab::Following,
            },
            &page("1"),
            None,
        );
        assert_eq!(cache.current().surface, Surface::default());
        assert_eq!(cache.current().status, FeedStatus::Loading);
        cache.open(Surface::Home {
            tab: HomeTab::Following,
        });
        assert_eq!(cache.current().status, FeedStatus::Ready);
        assert_eq!(cache.current().store.entries().len(), 1);
    }

    #[test]
    fn a_reply_is_inserted_only_in_conversations_that_hold_its_parent() {
        let mut cache = Cache::new(Surface::default());
        cache.receive(Surface::default(), &page("1"), None);
        cache.receive(post("1"), &page("1"), None);
        cache.receive(post("2"), &page("2"), None);
        cache.insert_reply(&PostIdentifier(String::from("1")), &make_post("answer"));
        let mut shown = |surface: Surface| {
            cache.open(surface);
            cache
                .current()
                .store
                .entries()
                .iter()
                .map(|entry| entry.identifier().0.clone())
                .collect::<Vec<_>>()
        };
        assert_eq!(shown(post("1")), ["1", "reply-answer"]);
        assert_eq!(shown(post("2")), ["2"]);
        assert_eq!(shown(Surface::default()), ["1"]);
    }

    #[test]
    fn the_cache_keeps_the_most_recent_surfaces_only() {
        let mut cache = Cache::new(post("0"));
        for identifier in 1..=CAPACITY {
            cache.open(post(&identifier.to_string()));
        }
        let kept = surfaces(&cache);
        assert_eq!(kept.len(), CAPACITY);
        assert_eq!(kept[0], post(&CAPACITY.to_string()));
        assert!(!kept.contains(&post("0")));
    }

    #[test]
    fn a_kept_surface_outlives_more_recent_surfaces() {
        let mut cache = Cache::new(Surface::Bookmarks);
        cache.receive(Surface::Bookmarks, &page("saved"), None);
        cache.keep(vec![Surface::Bookmarks]);
        for identifier in 1..=CAPACITY {
            cache.open(post(&identifier.to_string()));
        }
        let kept = surfaces(&cache);
        assert_eq!(kept.len(), CAPACITY);
        assert!(kept.contains(&Surface::Bookmarks));
        assert!(!kept.contains(&post("1")));
    }

    #[test]
    fn only_kept_surfaces_with_a_page_that_are_not_current_are_offered() {
        let mut cache = Cache::new(Surface::Bookmarks);
        cache.receive(Surface::Bookmarks, &page("saved"), None);
        cache.open(post("1"));
        cache.open(post("2"));
        cache.keep(vec![
            Surface::Bookmarks,
            post("1"),
            post("2"),
            Surface::Bookmarks,
        ]);
        let offered = cache
            .kept()
            .map(|slot| slot.surface.clone())
            .collect::<Vec<_>>();
        assert_eq!(offered, [Surface::Bookmarks]);
    }

    #[test]
    fn a_signed_out_cache_forgets_its_pages_but_not_what_is_kept_on_screen() {
        let mut cache = Cache::new(Surface::Bookmarks);
        cache.receive(Surface::Bookmarks, &page("saved"), None);
        cache.open(post("1"));
        cache.keep(vec![Surface::Bookmarks]);
        let mut emptied = cache.emptied();
        assert_eq!(emptied.kept().count(), 0);
        emptied.receive(Surface::Bookmarks, &page("again"), None);
        assert_eq!(emptied.kept().count(), 1);
    }

    #[test]
    fn home_feeds_stay_cached_however_many_surfaces_open_after_them() {
        let mut cache = Cache::new(Surface::default());
        cache.receive(
            Surface::Home {
                tab: HomeTab::Following,
            },
            &page("following"),
            None,
        );
        for identifier in 1..=CAPACITY * 2 {
            cache.open(post(&identifier.to_string()));
        }
        let kept = surfaces(&cache);
        assert_eq!(kept.len(), CAPACITY);
        assert_eq!(kept[0], post(&(CAPACITY * 2).to_string()));
        assert!(kept.contains(&Surface::default()));
        assert!(kept.contains(&Surface::Home {
            tab: HomeTab::Following
        }));
    }

    #[test]
    fn the_mentions_of_one_person_read_the_page_their_tab_has_already_loaded() {
        let mentions = Surface::notifications(NotificationsTab::Mentions);
        let from_one_person = Surface::Notifications {
            tab: NotificationsTab::Mentions,
            mentions: basalt_model::MentionsFilter::Author {
                handle: String::from("kit"),
            },
        };
        let mut cache = Cache::new(mentions.clone());
        cache.receive(mentions.clone(), &page("1"), None);
        cache.open(from_one_person.clone());
        assert_eq!(cache.current().surface, from_one_person);
        assert_eq!(cache.current().status, FeedStatus::Ready);
        assert_eq!(cache.current().store.entries().len(), 1);
        cache.receive(mentions.clone(), &page("2"), None);
        assert_eq!(cache.slots.len(), 1);
        assert_eq!(cache.current().surface, from_one_person);
        cache.open(mentions.clone());
        assert_eq!(cache.current().surface, mentions);
    }

    #[test]
    fn leaving_a_surface_while_it_loads_more_makes_it_ready_again() {
        let mut cache = Cache::new(post("1"));
        cache.receive(post("1"), &page("1"), None);
        cache.current_mut().status = FeedStatus::LoadingMore;
        cache.open(post("2"));
        cache.open(post("1"));
        assert_eq!(cache.current().status, FeedStatus::Ready);
    }

    fn header() -> Header {
        Header::Profile(Profile {
            identifier: AuthorIdentifier("user".to_string()),
            name: "User".to_string(),
            permalink: String::new(),
            handle: "user".to_string(),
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

    #[test]
    fn a_header_only_capture_updates_the_header_without_touching_the_feed() {
        let mut cache = Cache::new(post("1"));
        cache.receive(post("1"), &page("1"), None);
        let arrival = cache.receive(post("1"), &Page::default(), Some(&header()));
        assert_eq!(arrival, Arrival::Ignored);
        assert_eq!(cache.current().header, Some(header()));
        assert_eq!(cache.current().store.entries(), &[make_entry("1")]);
        assert_eq!(cache.current().status, FeedStatus::Ready);
        let continuation = Page {
            requested: Some(Cursor("bottom-1".into())),
            ..page("2")
        };
        assert_eq!(
            cache.receive(post("1"), &continuation, None),
            Arrival::Append
        );
    }

    #[test]
    fn a_header_only_capture_is_kept_for_its_own_surface() {
        let mut cache = Cache::new(post("1"));
        cache.receive(post("2"), &Page::default(), Some(&header()));
        assert_eq!(cache.current().surface, post("1"));
        assert_eq!(cache.current().header, None);
        cache.open(post("2"));
        assert_eq!(cache.current().header, Some(header()));
        assert_eq!(cache.current().status, FeedStatus::Loading);
    }

    #[test]
    fn a_header_from_an_ignored_page_does_not_replace_the_cached_header() {
        let header = header();
        let mut cache = Cache::new(post("1"));
        cache.receive(post("1"), &page("1"), Some(&header));
        assert!(cache.current().header.is_some());

        let different = Header::Profile(Profile {
            identifier: AuthorIdentifier("other".to_string()),
            name: "Other".to_string(),
            permalink: String::new(),
            handle: "other".to_string(),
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
        });
        let ignored_page = Page {
            focal_position: None,
            entries: vec![],
            is_placeholder: false,
            requested: Some(Cursor("unknown".to_string())),
            top: None,
            bottom: None,
        };
        let arrival = cache.receive(post("1"), &ignored_page, Some(&different));
        assert_eq!(arrival, Arrival::Ignored);
        assert_eq!(cache.current().header, Some(header));
    }

    #[test]
    fn a_header_only_page_still_keeps_its_header() {
        let mut cache = Cache::new(profile("reader", ProfileTab::Posts));
        let arrival = cache.receive(
            profile("reader", ProfileTab::Posts),
            &Page::default(),
            Some(&profile_header("reader")),
        );
        assert_eq!(arrival, Arrival::Ignored);
        assert!(cache.current().header.is_some());
    }

    #[test]
    fn a_profile_header_answers_for_every_tab_of_its_handle() {
        let mut cache = Cache::new(profile("reader", ProfileTab::Posts));
        cache.receive(
            profile("reader", ProfileTab::Posts),
            &page("1"),
            Some(&profile_header("reader")),
        );
        cache.open(profile("reader", ProfileTab::Replies));
        assert!(cache.current().header.is_none());
        assert!(cache.header().is_some());
        cache.open(profile("other", ProfileTab::Posts));
        assert!(cache.header().is_none());
    }

    #[test]
    fn a_profile_header_survives_eviction_of_the_posts_slot() {
        let mut cache = Cache::new(profile("reader", ProfileTab::Posts));
        cache.receive(
            profile("reader", ProfileTab::Posts),
            &Page::default(),
            Some(&profile_header("Reader")),
        );
        cache.open(profile("reader", ProfileTab::Replies));
        for identifier in 0..CAPACITY - 1 {
            cache.open(post(&identifier.to_string()));
        }
        cache.open(profile("READER", ProfileTab::Replies));
        assert_eq!(cache.header(), Some(&profile_header("Reader")));
    }
}
