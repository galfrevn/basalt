use std::collections::HashMap;

use basalt_model::{
    Change, Entry, Feed, FeedChange, Filtered, KeptChange, KeptFeed, Published, Snapshot, Surface,
    Update,
};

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

    pub fn revision(&self) -> u32 {
        self.revision
    }

    pub fn restart(&mut self, revision: u32, snapshot: Snapshot) {
        self.revision = revision;
        self.published = snapshot;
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
        connection,
        surface,
        header,
        viewer,
        feed,
        thread,
        preferences,
        trends,
        trends_updated_at,
        pending,
        notice,
        outgoing,
        restore_position,
        left_off,
        caught_up,
        kept,
        missed,
        digest,
        saved_at,
        saved_posts,
        unread_notifications,
        filtered_this_week,
        translations,
        accounts,
        tray,
    } = previous;
    let mut changes = Vec::new();
    if session != &next.session {
        changes.push(Change::Session(next.session));
    }
    if connection != &next.connection {
        changes.push(Change::Connection(next.connection));
    }
    if surface != &next.surface {
        changes.push(Change::Surface(next.surface.clone()));
    }
    if header != &next.header {
        changes.push(Change::Header(next.header.clone().map(Box::new)));
    }
    if viewer != &next.viewer {
        changes.push(Change::Viewer(next.viewer.clone()));
    }
    if feed != &next.feed {
        changes.push(Change::Feed(feed_change(
            shown(previous, &next.surface),
            &next.feed,
        )));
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
    if trends_updated_at != &next.trends_updated_at {
        changes.push(Change::TrendsUpdatedAt(next.trends_updated_at));
    }
    if pending != &next.pending {
        changes.push(Change::Pending(next.pending.clone()));
    }
    if notice != &next.notice {
        changes.push(Change::Notice(next.notice.clone()));
    }
    if outgoing != &next.outgoing {
        changes.push(Change::Outgoing(next.outgoing.clone()));
    }
    if restore_position != &next.restore_position {
        changes.push(Change::RestorePosition(next.restore_position.clone()));
    }
    if left_off != &next.left_off {
        changes.push(Change::LeftOff(next.left_off.clone()));
    }
    if caught_up != &next.caught_up {
        changes.push(Change::CaughtUp(next.caught_up.clone()));
    }
    if kept != &next.kept {
        changes.push(Change::Kept(
            next.kept
                .iter()
                .map(|next| kept_change(previous, next))
                .collect(),
        ));
    }
    if missed != &next.missed {
        changes.push(Change::Missed(next.missed));
    }
    if digest != &next.digest {
        changes.push(Change::Digest(next.digest.clone()));
    }
    if saved_at != &next.saved_at {
        changes.push(Change::SavedAt(next.saved_at));
    }
    if saved_posts != &next.saved_posts {
        changes.push(Change::SavedPosts(next.saved_posts));
    }
    if unread_notifications != &next.unread_notifications {
        changes.push(Change::UnreadNotifications(next.unread_notifications));
    }
    if filtered_this_week != &next.filtered_this_week {
        changes.push(Change::FilteredThisWeek(next.filtered_this_week.clone()));
    }
    if translations != &next.translations {
        changes.push(Change::Translations(next.translations.clone()));
    }
    if accounts != &next.accounts {
        changes.push(Change::Accounts(next.accounts.clone()));
    }
    if tray != &next.tray {
        changes.push(Change::Tray(next.tray.clone()));
    }
    changes
}

fn shown<'a>(previous: &'a Snapshot, surface: &Surface) -> Option<&'a Feed> {
    if &previous.surface == surface {
        return Some(&previous.feed);
    }
    previous
        .kept
        .iter()
        .find(|kept| &kept.surface == surface)
        .map(|kept| &kept.feed)
}

fn kept_change(previous: &Snapshot, next: &KeptFeed) -> KeptChange {
    let KeptFeed {
        surface,
        feed,
        title,
        updated_at,
    } = next;
    KeptChange {
        surface: surface.clone(),
        feed: feed_change(shown(previous, surface), feed),
        title: title.clone(),
        updated_at: *updated_at,
    }
}

fn feed_change(previous: Option<&Feed>, next: &Feed) -> FeedChange {
    let (entries, filtered): (&[Entry], &[Filtered]) = match previous {
        Some(Feed {
            status: _,
            entries,
            filtered,
        }) => (entries, filtered),
        None => (&[], &[]),
    };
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
        filtered: (filtered != next.filtered.as_slice()).then(|| next.filtered.clone()),
    }
}

#[cfg(test)]
mod tests;
