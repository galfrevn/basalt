use std::collections::HashSet;

use basalt_model::{Cursor, Entry, EntryIdentifier, Page};

#[derive(Default)]
pub struct Store {
    entries: Vec<Entry>,
    known: HashSet<EntryIdentifier>,
    top: Option<Cursor>,
    bottom: Option<Cursor>,
}

enum Arrival {
    Replace,
    Append,
    Prepend,
    Stale,
}

impl Store {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn receive(&mut self, page: &Page) {
        match self.arrival(page) {
            Arrival::Replace => {
                self.known.clear();
                self.entries = self.fresh(page);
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
                self.entries.splice(0..0, fresh);
                if page.top.is_some() {
                    self.top = page.top.clone();
                }
            }
            Arrival::Stale => {}
        }
    }

    pub fn entries(&self) -> &[Entry] {
        &self.entries
    }

    fn arrival(&self, page: &Page) -> Arrival {
        match &page.requested {
            None => Arrival::Replace,
            Some(cursor) if self.top.as_ref() == Some(cursor) => Arrival::Prepend,
            Some(cursor) if self.bottom.as_ref() == Some(cursor) => Arrival::Append,
            Some(_) => Arrival::Stale,
        }
    }

    fn fresh(&mut self, page: &Page) -> Vec<Entry> {
        page.entries
            .iter()
            .filter(|entry| self.known.insert(entry.identifier.clone()))
            .cloned()
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use basalt_model::{Author, AuthorIdentifier, Counts, Fragment, Post, PostIdentifier};

    fn make_entry(identifier: &str) -> Entry {
        Entry {
            identifier: EntryIdentifier(identifier.to_string()),
            post: Post {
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
            },
            reposted_by: None,
            is_promoted: false,
        }
    }

    fn make_page(
        entries: Vec<Entry>,
        requested: Option<&str>,
        top: Option<&str>,
        bottom: Option<&str>,
    ) -> basalt_model::Page {
        basalt_model::Page {
            entries,
            requested: requested.map(|value| Cursor(value.to_string())),
            top: top.map(|value| Cursor(value.to_string())),
            bottom: bottom.map(|value| Cursor(value.to_string())),
        }
    }

    #[test]
    fn a_page_with_no_requested_cursor_replaces_all_entries() {
        let mut store = Store::new();
        let page = make_page(
            vec![make_entry("1"), make_entry("2")],
            None,
            Some("top"),
            Some("bottom"),
        );
        store.receive(&page);
        assert_eq!(store.entries().len(), 2);
        assert_eq!(store.entries()[0].identifier, EntryIdentifier("1".into()));
    }

    #[test]
    fn an_append_page_adds_entries_not_yet_known() {
        let mut store = Store::new();
        let page = make_page(
            vec![make_entry("1"), make_entry("2")],
            None,
            Some("top1"),
            Some("bottom1"),
        );
        store.receive(&page);

        let page2 = make_page(
            vec![make_entry("2"), make_entry("3")],
            Some("bottom1"),
            Some("top2"),
            Some("bottom2"),
        );
        store.receive(&page2);
        assert_eq!(store.entries().len(), 3);
        assert_eq!(store.entries()[2].identifier, EntryIdentifier("3".into()));
        assert_eq!(
            store.bottom.as_ref().expect("a bottom cursor"),
            &Cursor("bottom2".into())
        );
    }

    #[test]
    fn a_prepend_page_adds_entries_not_yet_known_in_page_order() {
        let mut store = Store::new();
        let page = make_page(
            vec![make_entry("2"), make_entry("3")],
            None,
            Some("top_initial"),
            Some("bot_initial"),
        );
        store.receive(&page);

        let page2 = make_page(
            vec![make_entry("0"), make_entry("1")],
            Some("top_initial"),
            Some("top_new"),
            Some("bot_new"),
        );
        store.receive(&page2);
        assert_eq!(store.entries().len(), 4);
        assert_eq!(store.entries()[0].identifier, EntryIdentifier("0".into()));
        assert_eq!(store.entries()[1].identifier, EntryIdentifier("1".into()));
        assert_eq!(
            store.top.as_ref().expect("a top cursor"),
            &Cursor("top_new".into())
        );
    }

    #[test]
    fn a_page_for_a_cursor_the_feed_no_longer_holds_is_ignored() {
        let mut store = Store::new();
        let page = make_page(vec![make_entry("1")], None, Some("top1"), Some("bottom1"));
        store.receive(&page);

        let page2 = make_page(
            vec![make_entry("2")],
            Some("unknown"),
            Some("top2"),
            Some("bottom2"),
        );
        store.receive(&page2);
        assert_eq!(store.entries().len(), 1);
        assert_eq!(
            store.bottom.as_ref().expect("a bottom cursor"),
            &Cursor("bottom1".into())
        );
    }
}
