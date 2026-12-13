use std::collections::{BTreeSet, HashMap};

use basalt_model::{
    Account, AccountSummary, ActionKind, AssistantSettings, Capture, Change, Confirmation, Cursor,
    Entry, EntryIdentifier, Feed, FeedChange, FeedStatus, Header, HomeTab, KeptFeed, List,
    ListIdentifier, Location, Page, Position, PostIdentifier, Published, Snapshot, Surface, Trend,
};

use super::Outbox;
use crate::action::Step;
use crate::feed::tests::make_entry;
use crate::session::STEADY;
use crate::state::State;
use crate::storage::Storage;

fn snapshot(identifiers: &[&str]) -> Snapshot {
    let folder = tempfile::tempdir().unwrap();
    let mut snapshot = State::new(Storage::single(folder.path().to_path_buf())).snapshot();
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

fn apply(snapshot: &mut Snapshot, changes: Vec<Change>) {
    let previous = snapshot.clone();
    let shown_surface =
        changes
            .iter()
            .fold(previous.surface.clone(), |surface, change| match change {
                Change::Surface(next) => next.clone(),
                _ => surface,
            });
    for change in changes {
        match change {
            Change::Session(value) => snapshot.session = value,
            Change::Connection(value) => snapshot.connection = value,
            Change::Surface(value) => snapshot.surface = value,
            Change::Header(value) => snapshot.header = value.map(|header| *header),
            Change::Viewer(value) => snapshot.viewer = value,
            Change::Feed(value) => {
                snapshot.feed = apply_feed(base(&previous, &shown_surface), value);
            }
            Change::Thread(value) => snapshot.thread = value,
            Change::Preferences(value) => snapshot.preferences = *value,
            Change::Trends(value) => snapshot.trends = value,
            Change::TrendsUpdatedAt(value) => snapshot.trends_updated_at = value,
            Change::Pending(value) => snapshot.pending = value,
            Change::Outgoing(value) => snapshot.outgoing = value,
            Change::Notice(value) => snapshot.notice = value,
            Change::RestorePosition(value) => snapshot.restore_position = value,
            Change::LeftOff(value) => snapshot.left_off = value,
            Change::CaughtUp(value) => snapshot.caught_up = value,
            Change::Kept(value) => {
                snapshot.kept = value
                    .into_iter()
                    .map(|kept| KeptFeed {
                        feed: apply_feed(base(&previous, &kept.surface), kept.feed),
                        surface: kept.surface,
                        title: kept.title,
                        updated_at: kept.updated_at,
                    })
                    .collect();
            }
            Change::Missed(value) => snapshot.missed = value,
            Change::Digest(value) => snapshot.digest = value,
            Change::SavedAt(value) => snapshot.saved_at = value,
            Change::SavedPosts(value) => snapshot.saved_posts = value,
            Change::UnreadNotifications(value) => snapshot.unread_notifications = value,
            Change::FilteredThisWeek(value) => snapshot.filtered_this_week = value,
            Change::Translations(value) => snapshot.translations = value,
            Change::Accounts(value) => snapshot.accounts = value,
            Change::Tray(value) => snapshot.tray = value,
        }
    }
}

fn base(previous: &Snapshot, surface: &Surface) -> Feed {
    let kept = previous
        .kept
        .iter()
        .find(|kept| &kept.surface == surface)
        .map(|kept| kept.feed.clone());
    if &previous.surface == surface {
        previous.feed.clone()
    } else {
        kept.unwrap_or(Feed {
            status: FeedStatus::Loading,
            entries: Vec::new(),
            filtered: Vec::new(),
        })
    }
}

fn apply_feed(mut feed: Feed, change: FeedChange) -> Feed {
    let FeedChange {
        status,
        order,
        entries,
        filtered,
    } = change;
    let order = order.unwrap_or_else(|| {
        feed.entries
            .iter()
            .map(|entry| entry.identifier().clone())
            .collect()
    });
    let mut known = feed
        .entries
        .drain(..)
        .chain(entries)
        .map(|entry| (entry.identifier().clone(), entry))
        .collect::<HashMap<_, _>>();
    Feed {
        status,
        entries: order
            .iter()
            .map(|identifier| {
                known
                    .remove(identifier)
                    .expect("every ordered entry is known")
            })
            .collect(),
        filtered: filtered.unwrap_or(feed.filtered),
    }
}

struct Reader {
    outbox: Outbox,
    published: Published,
    changed: BTreeSet<String>,
}

impl Reader {
    fn new(state: &State) -> Self {
        let outbox = Outbox::new(state.snapshot());
        let published = outbox.published();
        Self {
            outbox,
            published,
            changed: BTreeSet::new(),
        }
    }

    fn follow(&mut self, state: &State) {
        let fresh = state.snapshot();
        if let Some(update) = self.outbox.update(fresh.clone()) {
            assert_eq!(update.base, self.published.revision);
            for change in &update.changes {
                let field = serde_json::to_value(change).unwrap()["field"]
                    .as_str()
                    .unwrap()
                    .to_owned();
                self.changed.insert(field);
            }
            apply(&mut self.published.snapshot, update.changes);
            self.published.revision = update.revision;
        }
        assert_eq!(self.published.snapshot, fresh);
    }
}

fn every_field(snapshot: &Snapshot) -> BTreeSet<String> {
    serde_json::to_value(snapshot)
        .unwrap()
        .as_object()
        .unwrap()
        .keys()
        .cloned()
        .collect()
}

fn dated(identifier: &str, minute: usize) -> Entry {
    let mut entry = make_entry(identifier);
    if let Entry::Post(post) = &mut entry {
        post.post.created_at = format!("2026-03-01T01:{minute:02}:00Z");
    }
    entry
}

fn home_page(count: usize) -> Vec<Entry> {
    (0..count)
        .map(|number| dated(&format!("home-{number}"), 59 - number))
        .collect()
}

fn capture(surface: Surface, entries: Vec<Entry>) -> Capture {
    Capture {
        surface,
        header: None,
        profile_identifier: None,
        page: Page {
            focal_position: None,
            entries,
            is_placeholder: false,
            requested: None,
            top: Some(Cursor(String::from("top"))),
            bottom: Some(Cursor(String::from("bottom"))),
        },
        trends: Vec::new(),
    }
}

fn spoken(identifier: &PostIdentifier) -> Entry {
    let mut entry = make_entry(&identifier.0);
    if let Entry::Post(post) = &mut entry {
        post.post.language = Some(String::from("Japanese"));
    }
    entry
}

fn conversation() -> (Surface, Capture) {
    let surface = Surface::Post {
        identifier: PostIdentifier(String::from("focal")),
    };
    let mut entries = ["focal", "first", "answer", "second"]
        .iter()
        .map(|identifier| make_entry(identifier))
        .collect::<Vec<_>>();
    for (position, parent) in [(1, "focal"), (2, "first"), (3, "focal")] {
        if let Entry::Post(post) = &mut entries[position] {
            post.reply_to = Some(PostIdentifier(String::from(parent)));
        }
    }
    (surface.clone(), capture(surface, entries))
}

#[test]
fn switching_to_a_kept_feed_sends_neither_feed_again() {
    let folder = tempfile::tempdir().unwrap();
    let mut state = State::new(Storage::single(folder.path().to_path_buf()));
    for _ in 0..STEADY {
        state.observe(Location::Timeline);
    }
    state.receive(&capture(Surface::default(), home_page(20)));
    state.receive(&capture(
        Surface::Bookmarks,
        ["first-mark", "second-mark"]
            .iter()
            .map(|identifier| make_entry(identifier))
            .collect(),
    ));
    state.keep(vec![Surface::default(), Surface::Bookmarks]);
    let mut outbox = Outbox::new(state.snapshot());
    state.open(Surface::Bookmarks);
    let update = outbox
        .update(state.snapshot())
        .expect("the surface changed");
    let feed = update
        .changes
        .iter()
        .find_map(|change| match change {
            Change::Feed(feed) => Some(feed),
            _ => None,
        })
        .expect("the shown feed changed");
    let kept = update
        .changes
        .iter()
        .find_map(|change| match change {
            Change::Kept(kept) => Some(kept),
            _ => None,
        })
        .expect("the kept feeds changed");
    assert_eq!(kept.len(), 1);
    assert_eq!(kept[0].surface, Surface::default());
    for sent in [feed, &kept[0].feed] {
        assert!(sent.entries.is_empty());
        assert_eq!(sent.order, None);
        assert_eq!(sent.filtered, None);
    }
}

#[test]
fn every_update_rebuilds_the_snapshot_a_full_fetch_returns() {
    let folder = tempfile::tempdir().unwrap();
    std::fs::write(
        folder.path().join("preferences.json"),
        r#"{"theme":"dark","caughtUpAt":"2026-03-01T01:30:00Z","forYouReading":{"seen":"home-5"}}"#,
    )
    .unwrap();
    let mut state = State::new(Storage::single(folder.path().to_path_buf()));
    let mut reader = Reader::new(&state);

    state.resume(HomeTab::ForYou, home_page(24), None);
    reader.follow(&state);
    assert_eq!(state.snapshot().feed.status, FeedStatus::Cached);
    assert!(state.snapshot().missed.is_some());
    assert!(state.snapshot().left_off.is_some());

    for _ in 0..STEADY {
        state.observe(Location::Timeline);
        reader.follow(&state);
    }
    let mut live = capture(Surface::default(), home_page(30));
    live.header = Some(Header::List(List {
        identifier: ListIdentifier(String::from("list")),
        name: String::from("list"),
        description: None,
        banner: None,
        members: None,
        followers: None,
        member_summary: None,
        follower_summary: None,
        member_avatars: Vec::new(),
        owner: None,
        is_private: false,
    }));
    live.trends = vec![Trend {
        name: String::from("trend"),
        context: None,
        post_count: None,
        query: String::from("trend"),
    }];
    state.receive(&live);
    reader.follow(&state);
    state.set_viewer(String::from("reader"));
    reader.follow(&state);

    assert!(state.open_digest().is_some());
    reader.follow(&state);
    state.close_digest();
    reader.follow(&state);

    state.act(basalt_model::Action::Like {
        identifier: PostIdentifier(String::from("home-1")),
    });
    reader.follow(&state);
    let Step::Run { .. } = state.next_action() else {
        panic!("the like runs");
    };
    state.confirm(&Confirmation::Failed {
        kind: ActionKind::Like,
        identifier: PostIdentifier(String::from("home-1")),
    });
    reader.follow(&state);
    state.set_hidden(String::from("home-2"), true).unwrap();
    reader.follow(&state);
    state.set_unread_notifications(3);
    reader.follow(&state);
    state.set_connection(basalt_model::Connection::Offline);
    reader.follow(&state);
    state.set_connection(basalt_model::Connection::Online);
    reader.follow(&state);

    state.open(Surface::Bookmarks);
    reader.follow(&state);
    state.receive(&capture(
        Surface::Bookmarks,
        ["first-mark", "second-mark", "third-mark", "promoted-mark"]
            .iter()
            .map(|identifier| {
                let mut entry = make_entry(identifier);
                if let Entry::Post(post) = &mut entry {
                    post.is_promoted = identifier == &"promoted-mark";
                }
                entry
            })
            .collect(),
    ));
    reader.follow(&state);
    state.remember_position(
        &Surface::Bookmarks,
        vec![Position {
            identifier: EntryIdentifier(String::from("second-mark")),
            offset: -40,
        }],
    );
    let mut last = capture(Surface::Bookmarks, vec![make_entry("last-mark")]);
    last.page.requested = Some(Cursor(String::from("bottom")));
    last.page.bottom = None;
    state.receive(&last);
    reader.follow(&state);
    state.keep(vec![Surface::default(), Surface::Bookmarks]);
    reader.follow(&state);
    assert_eq!(state.snapshot().kept.len(), 1);
    state.open(Surface::default());
    reader.follow(&state);
    state.open(Surface::Bookmarks);
    reader.follow(&state);
    state.keep(Vec::new());
    reader.follow(&state);
    let (post, folded) = conversation();
    state.open(post);
    state.receive(&folded);
    reader.follow(&state);
    state.set_collapsed(PostIdentifier(String::from("first")), true);
    reader.follow(&state);
    state.set_collapsed(PostIdentifier(String::from("first")), false);
    reader.follow(&state);
    state.act(basalt_model::Action::Reply {
        identifier: PostIdentifier(String::from("first")),
        text: String::from("calm"),
    });
    reader.follow(&state);
    state.open(Surface::Bookmarks);
    reader.follow(&state);
    assert!(state.snapshot().restore_position.is_some());
    state.acknowledge_restore(&Surface::Bookmarks);
    reader.follow(&state);

    state
        .preferences
        .set_assistant(AssistantSettings {
            remote_model: String::from("another"),
            ..AssistantSettings::default()
        })
        .unwrap();
    reader.follow(&state);

    let translated = PostIdentifier(String::from("first"));
    state.receive(&capture(
        Surface::Post {
            identifier: translated.clone(),
        },
        vec![spoken(&translated)],
    ));
    assert!(state.translate(translated.clone()));
    reader.follow(&state);
    state.finish_translation(&translated, String::from("good morning"));
    reader.follow(&state);

    state.set_accounts(vec![AccountSummary {
        account: Account::new(String::from("one")),
        unread: 2,
        is_active: true,
    }]);
    reader.follow(&state);

    assert_eq!(reader.changed, every_field(&state.snapshot()));
}
