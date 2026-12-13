use std::collections::{HashMap, HashSet};

use basalt_model::{Cursor, Entry, EntryIdentifier, Page, PostIdentifier};

#[derive(Default)]
pub struct Store {
    entries: Vec<Entry>,
    focal_position: Option<usize>,
    ranks: HashMap<EntryIdentifier, i64>,
    first_rank: i64,
    next_rank: i64,
    top: Option<Cursor>,
    bottom: Option<Cursor>,
    is_merging: bool,
    is_whole: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Arrival {
    Replace,
    Merge,
    Append,
    Prepend,
    Ignored,
}

impl Store {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn merging() -> Self {
        Self {
            is_merging: true,
            ..Self::default()
        }
    }

    pub fn receive(&mut self, page: &Page) -> Arrival {
        let arrival = self.arrival(page);
        match arrival {
            Arrival::Replace => {
                self.ranks.clear();
                self.entries = self.fresh(page);
                self.first_rank = 0;
                self.next_rank = self.entries.len() as i64;
                self.assign_ranks(0..self.entries.len(), 0);
                self.focal_position = page.focal_position.map(|position| {
                    page.entries[..position.min(page.entries.len())]
                        .iter()
                        .map(Entry::identifier)
                        .collect::<HashSet<_>>()
                        .len()
                });
                self.top = page.top.clone();
                self.bottom = page.bottom.clone();
                self.is_whole = page.bottom.is_none() && !page.is_placeholder;
            }
            Arrival::Append => {
                let fresh = self.fresh(page);
                let arrived = fresh.len();
                let start = self.entries.len();
                self.entries.extend(fresh);
                let first = self.next_rank;
                self.next_rank += (self.entries.len() - start) as i64;
                self.assign_ranks(start..self.entries.len(), first);
                if page.bottom.is_some() {
                    self.bottom = page.bottom.clone();
                }
                self.is_whole = arrived == 0 || page.bottom.is_none();
            }
            Arrival::Merge => {
                self.refresh_known(page);
                let fresh = self.fresh(page);
                self.insert_above(fresh);
                self.top = page.top.clone();
                self.bottom = page.bottom.clone();
                self.is_whole = page.bottom.is_none();
            }
            Arrival::Prepend => {
                let fresh = self.fresh(page);
                self.insert_above(fresh);
                if page.top.is_some() {
                    self.top = page.top.clone();
                }
            }
            Arrival::Ignored => {}
        }
        arrival
    }

    pub fn rank(&self, identifier: &EntryIdentifier) -> Option<i64> {
        self.ranks.get(identifier).copied()
    }

    pub fn entries(&self) -> &[Entry] {
        &self.entries
    }

    pub fn is_whole(&self) -> bool {
        self.is_whole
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
        if self.ranks.contains_key(entry.identifier()) {
            return false;
        }
        let rank = self
            .ranks
            .get(self.entries[position].identifier())
            .copied()
            .unwrap_or(self.next_rank);
        self.ranks.insert(entry.identifier().clone(), rank);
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
            None if self.is_merging && !self.entries.is_empty() => Arrival::Merge,
            None => Arrival::Replace,
            Some(cursor) if self.top.as_ref() == Some(cursor) => Arrival::Prepend,
            Some(cursor) if self.bottom.as_ref() == Some(cursor) => Arrival::Append,
            Some(_) => Arrival::Ignored,
        }
    }

    fn insert_above(&mut self, fresh: Vec<Entry>) {
        let position =
            usize::from(matches!(self.entries.first(), Some(Entry::Post(post)) if post.is_pinned));
        if let Some(focal_position) = &mut self.focal_position
            && position <= *focal_position
        {
            *focal_position += fresh.len();
        }
        let count = fresh.len();
        self.entries.splice(position..position, fresh);
        self.first_rank -= (position + count) as i64;
        self.assign_ranks(0..position + count, self.first_rank);
    }

    fn refresh_known(&mut self, page: &Page) {
        let arrived: HashMap<&EntryIdentifier, &Entry> = page
            .entries
            .iter()
            .map(|entry| (entry.identifier(), entry))
            .collect();
        for entry in &mut self.entries {
            if let Some(&arrived) = arrived.get(entry.identifier()) {
                *entry = arrived.clone();
            }
        }
    }

    fn fresh(&self, page: &Page) -> Vec<Entry> {
        let mut unique = HashSet::new();
        page.entries
            .iter()
            .filter(|entry| {
                !self.ranks.contains_key(entry.identifier())
                    && unique.insert(entry.identifier().clone())
            })
            .cloned()
            .collect()
    }

    fn assign_ranks(&mut self, positions: std::ops::Range<usize>, first: i64) {
        for (rank, entry) in (first..).zip(&self.entries[positions]) {
            self.ranks.insert(entry.identifier().clone(), rank);
        }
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
    fn ranks_follow_the_shown_order_after_every_kind_of_arrival() {
        let mut pinned = make_entry("pinned");
        if let Entry::Post(post) = &mut pinned {
            post.is_pinned = true;
        }
        let mut first = make_page(&["middle"], None, Some("top"), Some("bottom"));
        first.entries.insert(0, pinned);
        let mut store = Store::new();
        store.receive(&first);
        store.receive(&make_page(
            &["newer", "new"],
            Some("top"),
            Some("top-2"),
            None,
        ));
        store.receive(&make_page(&["newest"], Some("top-2"), None, None));
        store.receive(&make_page(&["older"], Some("bottom"), None, None));
        let mut ranked: Vec<_> = store
            .entries()
            .iter()
            .map(|entry| {
                (
                    store.rank(entry.identifier()).unwrap(),
                    entry.identifier().0.as_str(),
                )
            })
            .collect();
        ranked.sort();
        let order: Vec<_> = ranked
            .into_iter()
            .map(|(_, identifier)| identifier)
            .collect();
        assert_eq!(order, identifiers(&store));
        assert_eq!(
            order,
            ["pinned", "newest", "newer", "new", "middle", "older"]
        );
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

    fn merged(identifiers: &[&str]) -> Store {
        let mut store = Store::merging();
        store.receive(&make_page(identifiers, None, None, None));
        store
    }

    fn liked(identifier: &str) -> Entry {
        let mut entry = make_entry(identifier);
        if let Entry::Post(post) = &mut entry {
            post.post.is_liked = true;
        }
        entry
    }

    #[test]
    fn an_empty_merging_feed_is_replaced_by_its_first_page() {
        let mut store = Store::merging();
        let arrival = store.receive(&make_page(&["1"], None, Some("top"), Some("bottom")));
        assert_eq!(arrival, Arrival::Replace);
        assert_eq!(identifiers(&store), ["1"]);
    }

    #[test]
    fn a_first_page_merges_above_the_entries_already_shown() {
        let mut store = merged(&["shown", "kept", "older"]);
        let arrival = store.receive(&make_page(
            &["newer", "kept", "newest"],
            None,
            Some("live-top"),
            Some("live-bottom"),
        ));
        assert_eq!(arrival, Arrival::Merge);
        assert_eq!(
            identifiers(&store),
            ["newer", "newest", "shown", "kept", "older"]
        );
        assert_eq!(store.top, Some(Cursor("live-top".into())));
        assert_eq!(store.bottom, Some(Cursor("live-bottom".into())));
    }

    #[test]
    fn a_merged_page_refreshes_the_entries_it_shares_in_place() {
        let mut store = merged(&["first", "second"]);
        let mut page = make_page(&["new"], None, None, None);
        page.entries.push(liked("second"));
        store.receive(&page);
        assert_eq!(store.entries()[2], liked("second"));
        assert_eq!(store.entries()[1], make_entry("first"));
    }

    #[test]
    fn a_merged_feed_continues_from_the_live_cursors_in_the_shown_order() {
        let mut store = merged(&["shown"]);
        store.receive(&make_page(&["live"], None, Some("top"), Some("bottom")));
        assert_eq!(
            store.receive(&make_page(&["older"], Some("bottom"), None, None)),
            Arrival::Append
        );
        assert_eq!(
            store.receive(&make_page(&["polled"], Some("top"), None, None)),
            Arrival::Prepend
        );
        assert_eq!(identifiers(&store), ["polled", "live", "shown", "older"]);
        let ranks: Vec<_> = store
            .entries()
            .iter()
            .map(|entry| store.rank(entry.identifier()).unwrap())
            .collect();
        assert!(ranks.is_sorted());
    }

    #[test]
    fn a_page_on_an_empty_feed_that_asks_for_a_cursor_is_ignored() {
        let mut store = Store::new();
        let arrival = store.receive(&make_page(&["1"], Some("bottom"), None, None));
        assert_eq!(arrival, Arrival::Ignored);
        assert!(store.entries().is_empty());
    }
}
