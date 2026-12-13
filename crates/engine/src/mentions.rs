use std::borrow::Cow;

use basalt_model::{Entry, NotificationsTab, Surface};

pub fn shown<'entries>(surface: &Surface, entries: &'entries [Entry]) -> Cow<'entries, [Entry]> {
    let Some(handle) = author(surface) else {
        return Cow::Borrowed(entries);
    };
    Cow::Owned(
        entries
            .iter()
            .filter(|entry| is_written_by(entry, handle))
            .cloned()
            .collect(),
    )
}

pub fn author(surface: &Surface) -> Option<&str> {
    match surface {
        Surface::Notifications {
            tab: NotificationsTab::Mentions,
            mentions,
        } => mentions.author(),
        _ => None,
    }
}

fn is_written_by(entry: &Entry, handle: &str) -> bool {
    match entry {
        Entry::Post(entry) => is_same_handle(&entry.post.author.handle, handle),
        Entry::Notification(entry) => entry
            .notification
            .people
            .iter()
            .any(|author| is_same_handle(&author.handle, handle)),
        Entry::Person(_) | Entry::List(_) | Entry::Visit(_) | Entry::Hidden(_) => false,
    }
}

fn is_same_handle(first: &str, second: &str) -> bool {
    first.eq_ignore_ascii_case(second)
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        Author, AuthorIdentifier, Counts, EntryIdentifier, MentionsFilter, Notification,
        NotificationEntry, NotificationIdentifier, NotificationKind, Post, PostEntry,
        PostIdentifier,
    };

    use super::*;

    fn author_named(handle: &str) -> Author {
        Author {
            identifier: AuthorIdentifier(format!("{handle}-identifier")),
            name: String::from(handle),
            handle: String::from(handle),
            avatar: None,
            is_verified: false,
            joined_at: None,
        }
    }

    fn mention(identifier: &str, handle: &str) -> Entry {
        Entry::Post(PostEntry {
            identifier: EntryIdentifier(String::from(identifier)),
            post: Post {
                identifier: PostIdentifier(String::from(identifier)),
                author: author_named(handle),
                created_at: String::from("2026-03-01T00:00:00Z"),
                text: Vec::new(),
                media: Vec::new(),
                counts: Counts::default(),
                quote: None,
                is_quote_unavailable: false,
                preview: None,
                poll: None,
                permalink: String::new(),
                language: None,
                is_sensitive: false,
                is_liked: false,
                is_reposted: false,
                is_bookmarked: false,
            },
            reply_to: None,
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }

    fn notified(identifier: &str, people: &[&str]) -> Entry {
        Entry::Notification(NotificationEntry {
            identifier: EntryIdentifier(String::from(identifier)),
            notification: Notification {
                identifier: NotificationIdentifier(String::from(identifier)),
                kind: NotificationKind::Mentioned,
                people: people.iter().map(|handle| author_named(handle)).collect(),
                people_count: u32::try_from(people.len()).unwrap_or_default(),
                message: Vec::new(),
                created_at: String::from("2026-03-01T00:00:00Z"),
                post: None,
                target: None,
                is_unread: false,
            },
        })
    }

    fn mentions_from(handle: &str) -> Surface {
        Surface::Notifications {
            tab: NotificationsTab::Mentions,
            mentions: MentionsFilter::Author {
                handle: String::from(handle),
            },
        }
    }

    fn identifiers(entries: &[Entry]) -> Vec<String> {
        entries
            .iter()
            .map(|entry| entry.identifier().0.clone())
            .collect()
    }

    #[test]
    fn only_the_mentions_written_by_the_chosen_person_are_shown() {
        let entries = [
            mention("first", "kit"),
            mention("second", "zoe"),
            mention("third", "kit"),
        ];
        let shown = shown(&mentions_from("kit"), &entries);
        assert_eq!(identifiers(&shown), ["first", "third"]);
    }

    #[test]
    fn a_handle_matches_however_the_person_capitalizes_it() {
        let entries = [mention("first", "Kit")];
        let shown = shown(&mentions_from("kit"), &entries);
        assert_eq!(identifiers(&shown), ["first"]);
    }

    #[test]
    fn a_notification_is_kept_when_the_chosen_person_is_one_of_its_people() {
        let entries = [
            notified("first", &["kit", "zoe"]),
            notified("second", &["zoe"]),
        ];
        let shown = shown(&mentions_from("kit"), &entries);
        assert_eq!(identifiers(&shown), ["first"]);
    }

    #[test]
    fn mentions_from_everyone_are_shown_without_copying_them() {
        let entries = [mention("first", "kit"), mention("second", "zoe")];
        let shown = shown(
            &Surface::notifications(NotificationsTab::Mentions),
            &entries,
        );
        assert!(matches!(shown, Cow::Borrowed(_)));
        assert_eq!(identifiers(&shown), ["first", "second"]);
    }

    #[test]
    fn a_filter_outside_the_mentions_tab_shows_everything() {
        let entries = [mention("first", "kit"), mention("second", "zoe")];
        let all = Surface::Notifications {
            tab: NotificationsTab::All,
            mentions: MentionsFilter::Author {
                handle: String::from("kit"),
            },
        };
        assert_eq!(identifiers(&shown(&all, &entries)), ["first", "second"]);
        assert_eq!(
            identifiers(&shown(&Surface::Bookmarks, &entries)),
            ["first", "second"]
        );
    }
}
