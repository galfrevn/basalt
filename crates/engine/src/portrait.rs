use std::collections::HashMap;
use std::{iter, mem};

use basalt_model::{Author, Entry, Portrait, Post};

use crate::feed::Cache;

const REMEMBERED: usize = 512;

#[derive(Default)]
pub struct Portraits {
    known: Vec<Portrait>,
}

impl Portraits {
    pub fn remember(&mut self, seen: impl IntoIterator<Item = Portrait>) {
        let mut known: Vec<Portrait> = Vec::new();
        let mut positions = HashMap::new();
        for portrait in seen.into_iter().chain(mem::take(&mut self.known)) {
            match positions.get(&portrait.identifier) {
                Some(&position) => {
                    let fresher: &mut Portrait = &mut known[position];
                    fresher.banner = fresher.banner.take().or(portrait.banner);
                }
                None if known.len() < REMEMBERED => {
                    positions.insert(portrait.identifier.clone(), known.len());
                    known.push(portrait);
                }
                None => {}
            }
        }
        self.known = known;
    }

    pub fn known(&self) -> impl Iterator<Item = &Portrait> {
        self.known.iter()
    }

    pub fn find(&self, cache: &Cache, handle: &str) -> Option<Portrait> {
        let is_wanted = |candidate: &str| candidate.eq_ignore_ascii_case(handle);
        self.known
            .iter()
            .find(|portrait| is_wanted(&portrait.handle))
            .cloned()
            .or_else(|| {
                cache
                    .entries()
                    .flat_map(authors)
                    .find(|author| is_wanted(&author.handle))
                    .map(Portrait::from)
            })
    }
}

fn authors(entry: &Entry) -> Vec<&Author> {
    match entry {
        Entry::Post(entry) => written(&entry.post)
            .chain(entry.reposted_by.as_ref())
            .collect(),
        Entry::Notification(entry) => entry
            .notification
            .people
            .iter()
            .chain(entry.notification.post.iter().flat_map(written))
            .collect(),
        Entry::Person(_) | Entry::List(_) | Entry::Visit(_) | Entry::Hidden(_) => Vec::new(),
    }
}

fn written(post: &Post) -> impl Iterator<Item = &Author> {
    iter::once(&post.author).chain(post.quote.as_deref().map(|quote| &quote.author))
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        AuthorIdentifier, Cursor, EntryIdentifier, Fragment, HomeTab, Notification,
        NotificationEntry, NotificationIdentifier, NotificationKind, NotificationsTab, Page,
        PostEntry, Surface,
    };

    use super::*;
    use crate::feed::tests::make_post;

    fn author(handle: &str) -> Author {
        Author {
            identifier: AuthorIdentifier(format!("{handle}-identifier")),
            name: format!("{handle} name"),
            handle: handle.to_string(),
            avatar: Some(format!("https://example.org/{handle}.png")),
            is_verified: true,
            joined_at: None,
        }
    }

    fn card(handle: &str, followers: u32) -> Portrait {
        Portrait {
            bio: vec![Fragment::Text {
                text: format!("{handle} writes about calm software"),
            }],
            location: Some(String::from("Lisbon")),
            followers: Some(followers),
            following: Some(12),
            is_following_reader: Some(true),
            ..Portrait::from(&author(handle))
        }
    }

    fn page(entries: Vec<Entry>) -> Page {
        Page {
            focal_position: None,
            entries,
            is_placeholder: false,
            requested: None,
            top: None,
            bottom: Some(Cursor(String::from("bottom"))),
        }
    }

    fn post_entry(identifier: &str, written_by: Author) -> Entry {
        let mut post = make_post(identifier);
        post.author = written_by;
        Entry::Post(PostEntry {
            identifier: EntryIdentifier(identifier.to_string()),
            post,
            reply_to: None,
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }

    fn home() -> Surface {
        Surface::Home {
            tab: HomeTab::ForYou,
        }
    }

    fn cached(entries: Vec<Entry>) -> Cache {
        let mut cache = Cache::new(home());
        cache.receive(home(), &page(entries), None);
        cache
    }

    #[test]
    fn an_author_seen_only_in_a_post_is_known_by_name_handle_and_avatar() {
        let cache = cached(vec![post_entry("1", author("mara"))]);
        assert_eq!(
            Portraits::default().find(&cache, "mara"),
            Some(Portrait::from(&author("mara")))
        );
    }

    #[test]
    fn a_handle_is_found_whatever_its_case() {
        let cache = cached(vec![post_entry("1", author("Mara"))]);
        let mut portraits = Portraits::default();
        assert_eq!(
            portraits
                .find(&cache, "mARA")
                .map(|portrait| portrait.handle),
            Some(String::from("Mara"))
        );
        portraits.remember([card("Noa", 40)]);
        assert_eq!(
            portraits
                .find(&cache, "noa")
                .map(|portrait| portrait.handle),
            Some(String::from("Noa"))
        );
    }

    #[test]
    fn a_quoted_author_a_reposter_and_people_in_notifications_are_known() {
        let mut quoting = make_post("1");
        quoting.quote = Some(Box::new({
            let mut quoted = make_post("2");
            quoted.author = author("quoted");
            quoted
        }));
        let reposted = Entry::Post(PostEntry {
            identifier: EntryIdentifier(String::from("1")),
            post: quoting,
            reply_to: None,
            reposted_by: Some(author("reposter")),
            is_promoted: false,
            is_pinned: false,
            line: None,
        });
        let notified = Entry::Notification(NotificationEntry {
            identifier: EntryIdentifier(String::from("notification")),
            notification: Notification {
                identifier: NotificationIdentifier(String::from("notification")),
                kind: NotificationKind::Liked,
                people: vec![author("liker")],
                people_count: 1,
                message: Vec::new(),
                created_at: String::new(),
                post: None,
                target: None,
                is_unread: false,
            },
        });
        let notifications = Surface::Notifications {
            tab: NotificationsTab::All,
        };
        let mut cache = cached(vec![reposted]);
        cache.receive(notifications, &page(vec![notified]), None);
        for handle in ["quoted", "reposter", "liker"] {
            assert_eq!(
                Portraits::default()
                    .find(&cache, handle)
                    .map(|portrait| portrait.name),
                Some(format!("{handle} name"))
            );
        }
    }

    #[test]
    fn a_remembered_author_card_adds_the_bio_counts_location_and_follows_you() {
        let cache = cached(vec![post_entry("1", author("mara"))]);
        let mut portraits = Portraits::default();
        portraits.remember([card("mara", 120)]);
        assert_eq!(portraits.find(&cache, "mara"), Some(card("mara", 120)));
    }

    #[test]
    fn the_freshest_card_of_an_author_replaces_the_older_one() {
        let cache = cached(Vec::new());
        let mut portraits = Portraits::default();
        portraits.remember([card("mara", 120)]);
        portraits.remember([card("mara", 121), card("mara", 999)]);
        assert_eq!(
            portraits
                .find(&cache, "mara")
                .and_then(|portrait| portrait.followers),
            Some(121)
        );
    }

    #[test]
    fn a_visited_profile_lends_its_banner_to_later_cards_of_the_same_author() {
        let cache = cached(Vec::new());
        let mut portraits = Portraits::default();
        let banner = Some(String::from("https://example.org/mara-banner.jpg"));
        portraits.remember([Portrait {
            banner: banner.clone(),
            ..card("mara", 120)
        }]);
        portraits.remember([card("mara", 130)]);
        let portrait = portraits.find(&cache, "mara").expect("mara is known");
        assert_eq!(portrait.banner, banner);
        assert_eq!(portrait.followers, Some(130));
    }

    #[test]
    fn only_the_most_recently_seen_authors_are_remembered() {
        let cache = cached(Vec::new());
        let mut portraits = Portraits::default();
        portraits.remember([card("first", 1)]);
        portraits.remember((0..REMEMBERED).map(|count| card(&format!("later{count}"), 2)));
        assert_eq!(portraits.find(&cache, "first"), None);
        assert!(portraits.find(&cache, "later0").is_some());
    }

    #[test]
    fn a_handle_nobody_cached_is_unknown() {
        let cache = cached(vec![post_entry("1", author("mara"))]);
        assert_eq!(Portraits::default().find(&cache, "stranger"), None);
    }
}
