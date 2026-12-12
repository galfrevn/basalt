use std::collections::HashMap;

use basalt_model::{Change, Entry, Feed, FeedChange, Published, Snapshot, Update};

pub struct Outbox {
    revision: u32,
    published: Snapshot,
}

impl Outbox {
    pub fn new(snapshot: Snapshot) -> Self {
        Self {
            revision: 0,
            published: snapshot,
        }
    }

    pub fn published(&self) -> Published {
        Published {
            revision: self.revision,
            snapshot: self.published.clone(),
        }
    }

    pub fn update(&mut self, next: Snapshot) -> Option<Update> {
        let changes = changes(&self.published, &next);
        if changes.is_empty() {
            return None;
        }
        let base = self.revision;
        self.revision = self.revision.wrapping_add(1);
        self.published = next;
        Some(Update {
            base,
            revision: self.revision,
            changes,
        })
    }
}

fn changes(previous: &Snapshot, next: &Snapshot) -> Vec<Change> {
    let Snapshot {
        session,
        surface,
        header,
        viewer,
        feed,
        thread,
        preferences,
        trends,
        pending,
        notice,
        restore_position,
        left_off,
        missed,
        digest,
    } = previous;
    let mut changes = Vec::new();
    if session != &next.session {
        changes.push(Change::Session(next.session));
    }
    if surface != &next.surface {
        changes.push(Change::Surface(next.surface.clone()));
    }
    if header != &next.header {
        changes.push(Change::Header(next.header.clone()));
    }
    if viewer != &next.viewer {
        changes.push(Change::Viewer(next.viewer.clone()));
    }
    if feed != &next.feed {
        changes.push(Change::Feed(feed_change(feed, &next.feed)));
    }
    if thread != &next.thread {
        changes.push(Change::Thread(next.thread.clone()));
    }
    if preferences != &next.preferences {
        changes.push(Change::Preferences(Box::new(next.preferences.clone())));
    }
    if trends != &next.trends {
        changes.push(Change::Trends(next.trends.clone()));
    }
    if pending != &next.pending {
        changes.push(Change::Pending(next.pending.clone()));
    }
    if notice != &next.notice {
        changes.push(Change::Notice(next.notice.clone()));
    }
    if restore_position != &next.restore_position {
        changes.push(Change::RestorePosition(next.restore_position.clone()));
    }
    if left_off != &next.left_off {
        changes.push(Change::LeftOff(next.left_off.clone()));
    }
    if missed != &next.missed {
        changes.push(Change::Missed(next.missed));
    }
    if digest != &next.digest {
        changes.push(Change::Digest(next.digest.clone()));
    }
    changes
}

fn feed_change(previous: &Feed, next: &Feed) -> FeedChange {
    let Feed {
        status: _,
        entries,
        filtered,
    } = previous;
    let is_reordered = !entries
        .iter()
        .map(Entry::identifier)
        .eq(next.entries.iter().map(Entry::identifier));
    let known = entries
        .iter()
        .map(|entry| (entry.identifier(), entry))
        .collect::<HashMap<_, _>>();
    FeedChange {
        status: next.status,
        order: is_reordered.then(|| {
            next.entries
                .iter()
                .map(|entry| entry.identifier().clone())
                .collect()
        }),
        entries: next
            .entries
            .iter()
            .filter(|entry| known.get(entry.identifier()) != Some(entry))
            .cloned()
            .collect(),
        filtered: (filtered != &next.filtered).then(|| next.filtered.clone()),
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::{Change, Entry, FeedStatus, Snapshot};

    use super::Outbox;
    use crate::feed::tests::make_entry;
    use crate::state::State;

    fn snapshot(identifiers: &[&str]) -> Snapshot {
        let mut snapshot =
            State::new(std::env::temp_dir().join("basalt-outbox-never-written")).snapshot();
        snapshot.feed.status = FeedStatus::Ready;
        snapshot.feed.entries = identifiers.iter().map(|value| make_entry(value)).collect();
        snapshot
    }

    fn sent_entries(change: &Change) -> Vec<String> {
        let Change::Feed(feed) = change else {
            panic!("expected a feed change");
        };
        feed.entries
            .iter()
            .map(|entry| entry.identifier().0.clone())
            .collect()
    }

    #[test]
    fn an_unchanged_snapshot_sends_nothing() {
        let mut outbox = Outbox::new(snapshot(&["1", "2"]));
        assert_eq!(outbox.update(snapshot(&["1", "2"])), None);
        assert_eq!(outbox.published().revision, 0);
    }

    #[test]
    fn an_appended_page_sends_only_its_new_entries_and_the_whole_order() {
        let mut outbox = Outbox::new(snapshot(&["1", "2"]));
        let update = outbox
            .update(snapshot(&["1", "2", "3"]))
            .expect("the feed changed");
        assert_eq!(update.changes.len(), 1);
        assert_eq!(sent_entries(&update.changes[0]), vec!["3"]);
        let Change::Feed(feed) = &update.changes[0] else {
            unreachable!()
        };
        let order = feed
            .order
            .iter()
            .flatten()
            .map(|identifier| identifier.0.as_str())
            .collect::<Vec<_>>();
        assert_eq!(order, vec!["1", "2", "3"]);
        assert_eq!(feed.filtered, None);
    }

    fn numbered(count: usize) -> Snapshot {
        let names = (0..count)
            .map(|number| number.to_string())
            .collect::<Vec<_>>();
        snapshot(&names.iter().map(String::as_str).collect::<Vec<_>>())
    }

    #[test]
    fn an_appended_page_weighs_a_fraction_of_the_whole_feed() {
        let mut outbox = Outbox::new(numbered(100));
        let whole = serde_json::to_string(&numbered(110))
            .expect("the snapshot serializes")
            .len();
        let update = outbox.update(numbered(110)).expect("a page was appended");
        let sent = serde_json::to_string(&update)
            .expect("the update serializes")
            .len();
        assert!(sent * 4 < whole, "sent {sent} bytes of {whole}");
    }

    #[test]
    fn a_changed_entry_is_sent_again() {
        let mut outbox = Outbox::new(snapshot(&["1", "2"]));
        let mut next = snapshot(&["1", "2"]);
        let Entry::Post(liked) = &mut next.feed.entries[1] else {
            unreachable!()
        };
        liked.post.is_liked = true;
        let update = outbox.update(next).expect("a post changed");
        assert_eq!(sent_entries(&update.changes[0]), vec!["2"]);
    }

    #[test]
    fn a_status_change_sends_no_entries_and_no_order() {
        let mut outbox = Outbox::new(snapshot(&["1", "2"]));
        let mut next = snapshot(&["1", "2"]);
        next.feed.status = FeedStatus::LoadingMore;
        let update = outbox.update(next).expect("the status changed");
        assert!(sent_entries(&update.changes[0]).is_empty());
        let Change::Feed(feed) = &update.changes[0] else {
            unreachable!()
        };
        assert_eq!(feed.order, None);
    }

    #[test]
    fn each_update_names_the_revision_it_applies_to() {
        let mut outbox = Outbox::new(snapshot(&["1"]));
        let first = outbox.update(snapshot(&["1", "2"])).expect("changed");
        let second = outbox.update(snapshot(&["1", "2", "3"])).expect("changed");
        assert_eq!((first.base, first.revision), (0, 1));
        assert_eq!((second.base, second.revision), (1, 2));
        let published = outbox.published();
        assert_eq!(published.revision, 2);
        assert_eq!(published.snapshot, snapshot(&["1", "2", "3"]));
    }
}
