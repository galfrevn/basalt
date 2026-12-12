use std::collections::HashSet;

use basalt_model::{Cursor, Entry, EntryIdentifier, Page, PostIdentifier};

#[derive(Default)]
pub struct Store {
    entries: Vec<Entry>,
    focal_position: Option<usize>,
    known: HashSet<EntryIdentifier>,
    top: Option<Cursor>,
    bottom: Option<Cursor>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Arrival {
    Replace,
    Append,
    Prepend,
    Ignored,
}

impl Store {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn receive(&mut self, page: &Page) -> Arrival {
        let arrival = self.arrival(page);
        match arrival {
            Arrival::Replace => {
                self.known.clear();
                self.entries = self.fresh(page);
                self.focal_position = page.focal_position.map(|position| {
                    page.entries[..position.min(page.entries.len())]
                        .iter()
                        .map(Entry::identifier)
                        .collect::<HashSet<_>>()
                        .len()
                });
                self.top = page.top.clone();
                self.bottom = page.bottom.clone();
            }
            Arrival::Append => {
                let fresh = self.fresh(page);
                self.entries.extend(fresh);
                if page.bottom.is_some() {
                    self.bottom = page.bottom.clone();
                }
            }
            Arrival::Prepend => {
                let fresh = self.fresh(page);
                let position = usize::from(
                    matches!(self.entries.first(), Some(Entry::Post(post)) if post.is_pinned),
                );
                if let Some(focal_position) = &mut self.focal_position
                    && position <= *focal_position
                {
                    *focal_position += fresh.len();
                }
                self.entries.splice(position..position, fresh);
                if page.top.is_some() {
                    self.top = page.top.clone();
                }
            }
            Arrival::Ignored => {}
        }
        arrival
    }

    pub fn entries(&self) -> &[Entry] {
        &self.entries
    }

    pub fn focal_position(&self) -> Option<usize> {
        self.focal_position
    }

    pub fn entries_mut(&mut self) -> &mut [Entry] {
        &mut self.entries
    }

    pub fn insert_after(&mut self, parent: &PostIdentifier, entry: Entry) -> bool {
        let Some(position) = self.entries.iter().position(
            |candidate| matches!(candidate, Entry::Post(post) if &post.post.identifier == parent),
        ) else {
            return false;
        };
        if !self.known.insert(entry.identifier().clone()) {
            return false;
        }
        self.entries.insert(position + 1, entry);
        if let Some(focal_position) = &mut self.focal_position
            && position < *focal_position
        {
            *focal_position += 1;
        }
        true
    }

    fn arrival(&self, page: &Page) -> Arrival {
        match &page.requested {
            _ if page.is_placeholder && !self.entries.is_empty() => Arrival::Ignored,
            None => Arrival::Replace,
            Some(cursor) if self.top.as_ref() == Some(cursor) => Arrival::Prepend,
            Some(cursor) if self.bottom.as_ref() == Some(cursor) => Arrival::Append,
            Some(_) => Arrival::Ignored,
        }
    }

    fn fresh(&mut self, page: &Page) -> Vec<Entry> {
        page.entries
            .iter()
            .filter(|entry| self.known.insert(entry.identifier().clone()))
            .cloned()
            .collect()
    }
}

pub(super) fn is_empty(page: &Page) -> bool {
    page.entries.is_empty() && page.top.is_none() && page.bottom.is_none()
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use basalt_model::{Author, AuthorIdentifier, Counts, Fragment, Post, PostEntry};

    pub(crate) fn make_post(identifier: &str) -> Post {
        Post {
            identifier: PostIdentifier(identifier.to_string()),
            author: Author {
                identifier: AuthorIdentifier("a".to_string()),
                name: "A".to_string(),
                handle: "a".to_string(),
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
            is_liked: false,
            is_reposted: false,
            is_bookmarked: false,
        }
    }

    pub(crate) fn make_entry(identifier: &str) -> Entry {
        Entry::Post(PostEntry {
            reply_to: None,
            identifier: EntryIdentifier(identifier.to_string()),
            post: make_post(identifier),
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }

    fn make_page(
        identifiers: &[&str],
        requested: Option<&str>,
        top: Option<&str>,
        bottom: Option<&str>,
    ) -> Page {
        Page {
            focal_position: None,
            entries: identifiers.iter().map(|value| make_entry(value)).collect(),
            is_placeholder: false,
            requested: requested.map(|value| Cursor(value.to_string())),
            top: top.map(|value| Cursor(value.to_string())),
            bottom: bottom.map(|value| Cursor(value.to_string())),
        }
    }

    fn identifiers(store: &Store) -> Vec<&str> {
        store
            .entries()
            .iter()
            .map(|entry| entry.identifier().0.as_str())
            .collect()
    }

    fn loaded(identifiers: &[&str]) -> Store {
        let mut store = Store::new();
        store.receive(&make_page(identifiers, None, Some("top"), Some("bottom")));
        store
    }

    #[test]
    fn a_page_with_no_requested_cursor_replaces_all_entries() {
        let mut store = Store::new();
        let arrival = store.receive(&make_page(&["1", "2"], None, Some("top"), Some("bottom")));
        assert_eq!(arrival, Arrival::Replace);
        assert_eq!(identifiers(&store), ["1", "2"]);
    }

    #[test]
    fn a_placeholder_never_replaces_a_conversation_in_either_arrival_order() {
        let mut placeholder = make_page(&["focal"], None, None, None);
        placeholder.is_placeholder = true;
        let detail = make_page(&["ancestor", "focal", "reply"], None, None, Some("more"));
        for placeholder_first in [true, false] {
            let mut store = Store::new();
            if placeholder_first {
                store.receive(&placeholder);
                assert_eq!(identifiers(&store), ["focal"]);
                store.receive(&detail);
            } else {
                store.receive(&detail);
                assert_eq!(store.receive(&placeholder), Arrival::Ignored);
            }
            assert_eq!(identifiers(&store), ["ancestor", "focal", "reply"]);
            assert_eq!(store.bottom, Some(Cursor("more".into())));
        }
    }

    #[test]
    fn a_page_for_the_bottom_cursor_appends_entries_not_yet_known() {
        let mut store = loaded(&["1", "2"]);
        let arrival = store.receive(&make_page(
            &["2", "3"],
            Some("bottom"),
            Some("top2"),
            Some("bottom2"),
        ));
        assert_eq!(arrival, Arrival::Append);
        assert_eq!(identifiers(&store), ["1", "2", "3"]);
        assert_eq!(store.bottom, Some(Cursor("bottom2".into())));
        assert_eq!(store.top, Some(Cursor("top".into())));
    }

    #[test]
    fn a_page_for_the_top_cursor_prepends_new_posts_and_keeps_the_end() {
        let mut store = loaded(&["2", "3"]);
        let arrival = store.receive(&make_page(
            &["0", "1", "2"],
            Some("top"),
            Some("top2"),
            Some("gap"),
        ));
        assert_eq!(arrival, Arrival::Prepend);
        assert_eq!(identifiers(&store), ["0", "1", "2", "3"]);
        assert_eq!(store.top, Some(Cursor("top2".into())));
        assert_eq!(store.bottom, Some(Cursor("bottom".into())));
    }

    #[test]
    fn a_polled_top_page_without_new_posts_only_moves_the_top_cursor() {
        let mut store = loaded(&["1", "2"]);
        store.receive(&make_page(&[], Some("top"), Some("top2"), None));
        assert_eq!(identifiers(&store), ["1", "2"]);
        assert_eq!(store.top, Some(Cursor("top2".into())));
        let next = store.receive(&make_page(&["0"], Some("top2"), Some("top3"), None));
        assert_eq!(next, Arrival::Prepend);
        assert_eq!(identifiers(&store), ["0", "1", "2"]);
    }

    #[test]
    fn a_page_for_a_cursor_the_feed_no_longer_holds_is_ignored() {
        let mut store = loaded(&["1"]);
        let arrival = store.receive(&make_page(
            &["2"],
            Some("unknown"),
            Some("top2"),
            Some("bottom2"),
        ));
        assert_eq!(arrival, Arrival::Ignored);
        assert_eq!(identifiers(&store), ["1"]);
        assert_eq!(store.bottom, Some(Cursor("bottom".into())));
    }

    #[test]
    fn a_fresh_first_page_after_a_tab_switch_replaces_the_feed_and_its_cursors() {
        let mut store = loaded(&["1", "2"]);
        store.receive(&make_page(&["3"], Some("bottom"), None, Some("bottom2")));
        let arrival = store.receive(&make_page(
            &["2", "9"],
            None,
            Some("other-top"),
            Some("other-bottom"),
        ));
        assert_eq!(arrival, Arrival::Replace);
        assert_eq!(identifiers(&store), ["2", "9"]);
        assert_eq!(store.top, Some(Cursor("other-top".into())));
        assert_eq!(store.bottom, Some(Cursor("other-bottom".into())));
    }

    #[test]
    fn a_late_page_from_the_previous_tab_is_ignored_after_a_switch() {
        let mut store = loaded(&["1"]);
        store.receive(&make_page(
            &["5"],
            None,
            Some("other-top"),
            Some("other-bottom"),
        ));
        let arrival = store.receive(&make_page(&["2"], Some("bottom"), None, Some("bottom2")));
        assert_eq!(arrival, Arrival::Ignored);
        assert_eq!(identifiers(&store), ["5"]);
    }

    #[test]
    fn an_empty_first_page_without_cursors_replaces_the_feed() {
        let mut store = loaded(&["1"]);
        let arrival = store.receive(&make_page(&[], None, None, None));
        assert_eq!(arrival, Arrival::Replace);
        assert!(identifiers(&store).is_empty());
        assert_eq!(store.top, None);
        assert_eq!(store.bottom, None);
    }

    #[test]
    fn a_top_page_keeps_the_pinned_post_first() {
        let mut pinned = make_entry("pinned");
        if let Entry::Post(post) = &mut pinned {
            post.is_pinned = true;
        }
        let mut first = make_page(&["older"], None, Some("top"), None);
        first.entries.insert(0, pinned);
        let mut store = Store::new();
        store.receive(&first);
        store.receive(&make_page(&["newer"], Some("top"), None, None));
        assert_eq!(identifiers(&store), ["pinned", "newer", "older"]);
    }

    #[test]
    fn an_entry_is_inserted_right_under_its_parent_once() {
        let mut store = loaded(&["1", "2"]);
        let parent = PostIdentifier(String::from("1"));
        assert!(store.insert_after(&parent, make_entry("reply")));
        assert!(!store.insert_after(&parent, make_entry("reply")));
        assert_eq!(identifiers(&store), ["1", "reply", "2"]);
    }

    #[test]
    fn an_entry_without_its_parent_in_the_feed_is_not_inserted() {
        let mut store = loaded(&["1"]);
        let parent = PostIdentifier(String::from("missing"));
        assert!(!store.insert_after(&parent, make_entry("reply")));
        assert_eq!(identifiers(&store), ["1"]);
    }

    #[test]
    fn a_page_on_an_empty_feed_that_asks_for_a_cursor_is_ignored() {
        let mut store = Store::new();
        let arrival = store.receive(&make_page(&["1"], Some("bottom"), None, None));
        assert_eq!(arrival, Arrival::Ignored);
        assert!(store.entries().is_empty());
    }
}
