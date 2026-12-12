use basalt_model::{Entry, FeedStatus, Header, Page, Surface};

use super::store::{Arrival, Store, is_empty};

pub const CAPACITY: usize = 8;

pub struct Slot {
    pub surface: Surface,
    pub status: FeedStatus,
    pub store: Store,
    pub header: Option<Header>,
}

impl Slot {
    fn new(surface: Surface) -> Self {
        Self {
            surface,
            status: FeedStatus::Loading,
            store: Store::new(),
            header: None,
        }
    }

    fn receive(&mut self, page: &Page) -> Arrival {
        let arrival = self.store.receive(page);
        if matches!(arrival, Arrival::Replace | Arrival::Append) {
            self.status = FeedStatus::Ready;
        }
        arrival
    }
}

pub struct Cache {
    slots: Vec<Slot>,
}

impl Cache {
    pub fn new(current: Surface) -> Self {
        Self {
            slots: vec![Slot::new(current)],
        }
    }

    pub fn current(&self) -> &Slot {
        &self.slots[0]
    }

    pub fn current_mut(&mut self) -> &mut Slot {
        &mut self.slots[0]
    }

    pub fn open(&mut self, surface: Surface) {
        let slot = match self.position(&surface) {
            Some(position) => self.slots.remove(position),
            None => Slot::new(surface),
        };
        self.slots.insert(0, slot);
        for other in self.slots.iter_mut().skip(1) {
            if other.status == FeedStatus::LoadingMore {
                other.status = FeedStatus::Ready;
            }
        }
        self.slots.truncate(CAPACITY);
    }

    pub fn receive(&mut self, surface: Surface, page: &Page, header: Option<&Header>) -> Arrival {
        let position = match self.position(&surface) {
            Some(position) => position,
            None => {
                self.slots.insert(1, Slot::new(surface));
                self.slots.truncate(CAPACITY);
                1
            }
        };
        let slot = &mut self.slots[position];
        let arrival = slot.receive(page);
        let is_header_only = page.requested.is_none() && is_empty(page);
        if (!matches!(arrival, Arrival::Ignored) || is_header_only)
            && let Some(header) = header
        {
            slot.header = Some(header.clone());
        }
        arrival
    }

    pub fn header(&self) -> Option<&Header> {
        let current = self.current();
        if current.header.is_some() {
            return current.header.as_ref();
        }
        let Surface::Profile { handle, .. } = &current.surface else {
            return None;
        };
        self.slots
            .iter()
            .find_map(|slot| match slot.header.as_ref() {
                Some(Header::Profile(profile)) if &profile.handle == handle => slot.header.as_ref(),
                _ => None,
            })
    }

    pub fn entries(&self) -> impl Iterator<Item = &Entry> {
        self.slots.iter().flat_map(|slot| slot.store.entries())
    }

    fn position(&self, surface: &Surface) -> Option<usize> {
        self.slots.iter().position(|slot| &slot.surface == surface)
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::{AuthorIdentifier, Cursor, HomeTab, PostIdentifier, Profile, ProfileTab};

    use super::*;
    use crate::feed::store::tests::make_entry;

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
            is_verified: false,
            is_protected: false,
            is_followed_by_reader: None,
            is_following_reader: None,
        })
    }

    fn page(identifier: &str) -> Page {
        Page {
            entries: vec![make_entry(identifier)],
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
    fn leaving_a_surface_while_it_loads_more_makes_it_ready_again() {
        let mut cache = Cache::new(post("1"));
        cache.receive(post("1"), &page("1"), None);
        cache.current_mut().status = FeedStatus::LoadingMore;
        cache.open(post("2"));
        cache.open(post("1"));
        assert_eq!(cache.current().status, FeedStatus::Ready);
    }

    #[test]
    fn a_header_from_an_ignored_page_does_not_replace_the_cached_header() {
        let header = Header::Profile(Profile {
            identifier: AuthorIdentifier("user".to_string()),
            name: "User".to_string(),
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
            is_verified: false,
            is_protected: false,
            is_followed_by_reader: None,
            is_following_reader: None,
        });
        let mut cache = Cache::new(post("1"));
        cache.receive(post("1"), &page("1"), Some(&header));
        assert!(cache.current().header.is_some());

        let different = Header::Profile(Profile {
            identifier: AuthorIdentifier("other".to_string()),
            name: "Other".to_string(),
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
            is_verified: false,
            is_protected: false,
            is_followed_by_reader: None,
            is_following_reader: None,
        });
        let ignored_page = Page {
            entries: vec![],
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
}
