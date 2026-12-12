use basalt_model::{Entry, FeedStatus, Header, Page, Surface};

use super::store::{Arrival, Store};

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
        if let Some(header) = header {
            slot.header = Some(header.clone());
        }
        slot.receive(page)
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
    use basalt_model::{Cursor, HomeTab, PostIdentifier};

    use super::*;
    use crate::feed::store::tests::make_entry;

    fn post(identifier: &str) -> Surface {
        Surface::Post {
            identifier: PostIdentifier(identifier.to_string()),
        }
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
}
