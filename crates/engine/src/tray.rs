use std::time::{Duration, SystemTime};

use basalt_model::{Entry, EntryIdentifier, TrayNotification};

use crate::filter::{Place, Rules};

pub const PAUSE: Duration = Duration::from_secs(60 * 60);
pub const MOST_NOTIFICATIONS: usize = 3;
pub const MOST_COUNTED: u32 = 99;

const WIDTH: f64 = 332.0;
const PADDING: f64 = 6.0;
const HEADER: f64 = 23.0;
const NOTIFICATION: f64 = 33.0;
const SEPARATOR: f64 = 9.0;
const ITEM: f64 = 30.0;
const EDGE: f64 = 8.0;
const GAP: f64 = 6.0;

#[derive(Default)]
pub struct Pause {
    until: Option<SystemTime>,
}

impl Pause {
    pub fn begin(&mut self, now: SystemTime) {
        self.until = Some(now + PAUSE);
    }

    pub fn end(&mut self) {
        self.until = None;
    }

    pub fn until(&self, now: SystemTime) -> Option<SystemTime> {
        self.until.filter(|until| *until > now)
    }

    pub fn is_paused(&self, now: SystemTime) -> bool {
        self.until(now).is_some()
    }
}

pub fn badge(unread: u32, is_paused: bool) -> Option<String> {
    if is_paused || unread == 0 {
        return None;
    }
    Some(if unread > MOST_COUNTED {
        format!("{MOST_COUNTED}+")
    } else {
        unread.to_string()
    })
}

pub fn notifications(entries: &[Entry], rules: &Rules) -> Vec<TrayNotification> {
    entries
        .iter()
        .filter(|entry| is_shown(entry, rules))
        .filter_map(|entry| match entry {
            Entry::Notification(entry) => Some(&entry.notification),
            _ => None,
        })
        .take(MOST_NOTIFICATIONS)
        .map(|notification| TrayNotification {
            identifier: notification.identifier.clone(),
            kind: notification.kind,
            message: notification.message.clone(),
            names: notification
                .people
                .iter()
                .map(|person| person.name.clone())
                .collect(),
            created_at: notification.created_at.clone(),
            is_unread: notification.is_unread,
        })
        .collect()
}

pub fn new_posts(entries: &[Entry], seen: Option<&EntryIdentifier>, rules: &Rules) -> u32 {
    let Some(boundary) =
        seen.and_then(|seen| entries.iter().position(|entry| entry.identifier() == seen))
    else {
        return 0;
    };
    let count = entries[..boundary]
        .iter()
        .filter(|entry| matches!(entry, Entry::Post(_)) && is_shown(entry, rules))
        .count();
    u32::try_from(count).unwrap_or(u32::MAX)
}

fn is_shown(entry: &Entry, rules: &Rules) -> bool {
    rules.reason(entry, Place::Feed).is_none()
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ScreenBounds {
    pub left: f64,
    pub right: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct MenuBarItem {
    pub center: f64,
    pub bottom: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Popover {
    pub left: f64,
    pub top: f64,
    pub width: f64,
    pub height: f64,
}

impl Popover {
    pub fn height(notifications: usize, has_missed: bool) -> f64 {
        let header = if notifications == 0 {
            0.0
        } else {
            HEADER + notifications as f64 * NOTIFICATION + SEPARATOR
        };
        let missed = if has_missed { ITEM } else { 0.0 };
        2.0 * PADDING + header + ITEM + missed + SEPARATOR + 3.0 * ITEM
    }

    pub fn place(item: MenuBarItem, screen: ScreenBounds, height: f64) -> Self {
        let furthest = (screen.right - EDGE - WIDTH).max(screen.left + EDGE);
        Self {
            left: (item.center - WIDTH / 2.0).clamp(screen.left + EDGE, furthest),
            top: item.bottom + GAP,
            width: WIDTH,
            height,
        }
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        Author, AuthorIdentifier, Counts, Fragment, Notification, NotificationEntry,
        NotificationIdentifier, NotificationKind, Post, PostEntry, PostIdentifier, Surface, Visit,
        VisitEntry,
    };

    use super::*;

    fn author(name: &str) -> Author {
        Author {
            identifier: AuthorIdentifier(String::from(name)),
            name: String::from(name),
            handle: String::from(name),
            avatar: None,
            is_verified: false,
            joined_at: None,
        }
    }

    fn notification(identifier: &str, is_unread: bool) -> Entry {
        Entry::Notification(NotificationEntry {
            identifier: EntryIdentifier(String::from(identifier)),
            notification: Notification {
                identifier: NotificationIdentifier(String::from(identifier)),
                kind: NotificationKind::Liked,
                people: vec![author("Reader")],
                people_count: 1,
                message: vec![Fragment::Text {
                    text: String::from("Reader liked your post"),
                }],
                created_at: String::from("2026-12-12T09:41:00.000Z"),
                post: None,
                target: None,
                is_unread,
            },
        })
    }

    fn post(identifier: &str) -> Entry {
        Entry::Post(PostEntry {
            identifier: EntryIdentifier(String::from(identifier)),
            post: Post {
                identifier: PostIdentifier(String::from(identifier)),
                author: author("Writer"),
                created_at: String::from("2026-12-12T09:00:00.000Z"),
                text: vec![Fragment::Text {
                    text: String::from("A calm note"),
                }],
                media: Vec::new(),
                preview: None,
                counts: Counts::default(),
                quote: None,
                poll: None,
                permalink: String::new(),
                is_liked: false,
                is_reposted: false,
                is_bookmarked: false,
                is_quote_unavailable: false,
                language: None,
                is_sensitive: false,
            },
            reply_to: None,
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }

    fn other(identifier: &str) -> Entry {
        Entry::Visit(VisitEntry {
            identifier: EntryIdentifier(String::from(identifier)),
            visited_at: String::from("2026-12-12T09:00:00.000Z"),
            surface: Surface::default(),
            visit: Visit::Search {
                query: String::from("rust"),
            },
        })
    }

    #[test]
    fn the_menu_bar_counts_the_notifications_nobody_has_read() {
        assert_eq!(badge(3, false).as_deref(), Some("3"));
    }

    #[test]
    fn a_menu_bar_without_unread_notifications_shows_no_count() {
        assert_eq!(badge(0, false), None);
    }

    #[test]
    fn a_paused_menu_bar_shows_no_count() {
        assert_eq!(badge(12, true), None);
    }

    #[test]
    fn a_count_too_long_for_the_menu_bar_is_shortened() {
        assert_eq!(badge(100, false).as_deref(), Some("99+"));
        assert_eq!(badge(99, false).as_deref(), Some("99"));
    }

    #[test]
    fn the_popover_shows_the_three_newest_notifications_and_keeps_their_order() {
        let entries = [
            notification("first", true),
            other("a visit among them"),
            notification("second", false),
            notification("third", false),
            notification("fourth", false),
        ];
        let rows = notifications(&entries, &Rules::new());
        assert_eq!(rows.len(), MOST_NOTIFICATIONS);
        assert_eq!(rows[0].identifier.0, "first");
        assert_eq!(rows[2].identifier.0, "third");
        assert!(rows[0].is_unread);
        assert_eq!(rows[0].names, ["Reader"]);
    }

    #[test]
    fn a_feed_without_notifications_fills_no_rows() {
        assert!(notifications(&[other("alone")], &Rules::new()).is_empty());
    }

    #[test]
    fn the_posts_above_where_the_reader_stopped_are_the_new_ones() {
        let entries = [
            post("newest"),
            post("second"),
            other("a visit"),
            post("where the reader stopped"),
            post("older"),
        ];
        let rules = Rules::new();
        let seen = EntryIdentifier(String::from("where the reader stopped"));
        assert_eq!(new_posts(&entries, Some(&seen), &rules), 2);
    }

    #[test]
    fn a_feed_the_reader_has_never_opened_has_no_new_posts() {
        let entries = [post("newest")];
        let rules = Rules::new();
        let missing = EntryIdentifier(String::from("not in this feed"));
        assert_eq!(new_posts(&entries, None, &rules), 0);
        assert_eq!(new_posts(&entries, Some(&missing), &rules), 0);
    }

    #[test]
    fn a_pause_lasts_an_hour_and_then_ends_on_its_own() {
        let now = SystemTime::UNIX_EPOCH + Duration::from_secs(1_000_000);
        let mut pause = Pause::default();
        assert!(!pause.is_paused(now));
        pause.begin(now);
        assert!(pause.is_paused(now + Duration::from_secs(59 * 60)));
        assert!(!pause.is_paused(now + PAUSE));
        assert_eq!(pause.until(now), Some(now + PAUSE));
        assert_eq!(pause.until(now + PAUSE), None);
    }

    #[test]
    fn ending_a_pause_lets_the_feed_refresh_again() {
        let now = SystemTime::UNIX_EPOCH + Duration::from_secs(1_000_000);
        let mut pause = Pause::default();
        pause.begin(now);
        pause.end();
        assert!(!pause.is_paused(now));
    }

    const WHOLE_SCREEN: ScreenBounds = ScreenBounds {
        left: 0.0,
        right: 1440.0,
    };

    fn placed(center: f64, screen: ScreenBounds) -> Popover {
        Popover::place(
            MenuBarItem {
                center,
                bottom: 24.0,
            },
            screen,
            Popover::height(MOST_NOTIFICATIONS, true),
        )
    }

    #[test]
    fn the_popover_is_as_tall_as_the_rows_it_shows() {
        assert_eq!(Popover::height(MOST_NOTIFICATIONS, true), 302.0);
        assert_eq!(Popover::height(MOST_NOTIFICATIONS, false), 272.0);
        assert_eq!(Popover::height(0, true), 171.0);
        assert_eq!(Popover::height(0, false), 141.0);
    }

    #[test]
    fn the_popover_hangs_under_the_menu_bar_item_it_belongs_to() {
        let popover = placed(500.0, WHOLE_SCREEN);
        assert_eq!(popover.left, 500.0 - WIDTH / 2.0);
        assert_eq!(popover.top, 30.0);
        assert_eq!(popover.width, WIDTH);
        assert_eq!(popover.height, 302.0);
    }

    #[test]
    fn a_popover_that_would_leave_the_screen_stays_inside_it() {
        assert_eq!(placed(1430.0, WHOLE_SCREEN).left, 1440.0 - EDGE - WIDTH);
        assert_eq!(placed(10.0, WHOLE_SCREEN).left, EDGE);
    }

    #[test]
    fn a_screen_narrower_than_the_popover_keeps_its_left_edge_visible() {
        let narrow = ScreenBounds {
            left: 0.0,
            right: 300.0,
        };
        assert_eq!(placed(150.0, narrow).left, EDGE);
    }
}
