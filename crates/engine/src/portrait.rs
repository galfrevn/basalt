use std::iter;

use basalt_model::{Author, Entry, Portrait, Post};

use crate::feed::Cache;

pub fn find(cache: &Cache, handle: &str) -> Option<Portrait> {
    let is_wanted = |candidate: &str| candidate.eq_ignore_ascii_case(handle);
    let profile = || {
        cache
            .profiles()
            .find(|profile| is_wanted(&profile.handle))
            .map(Portrait::from)
    };
    let person = || {
        cache.entries().find_map(|entry| match entry {
            Entry::Person(entry) if is_wanted(&entry.person.handle) => {
                Some(Portrait::from(&entry.person))
            }
            _ => None,
        })
    };
    let author = || {
        cache
            .entries()
            .flat_map(authors)
            .find(|author| is_wanted(&author.handle))
            .map(Portrait::from)
    };
    profile().or_else(person).or_else(author)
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
        Entry::Person(_) | Entry::List(_) | Entry::Visit(_) => Vec::new(),
    }
}

fn written(post: &Post) -> impl Iterator<Item = &Author> {
    iter::once(&post.author).chain(post.quote.as_deref().map(|quote| &quote.author))
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        AuthorIdentifier, Cursor, EntryIdentifier, Fragment, Header, HomeTab, Notification,
        NotificationEntry, NotificationIdentifier, NotificationKind, NotificationsTab, Page,
        Person, PersonEntry, PostEntry, Profile, ProfileTab, SearchTab, Surface,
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
        }
    }

    fn bio(text: &str) -> Vec<Fragment> {
        vec![Fragment::Text {
            text: text.to_string(),
        }]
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

    fn person_entry(handle: &str) -> Entry {
        let known = author(handle);
        Entry::Person(PersonEntry {
            identifier: EntryIdentifier(format!("person-{handle}")),
            person: Person {
                identifier: known.identifier,
                name: known.name,
                handle: known.handle,
                avatar: known.avatar,
                bio: bio("a person bio"),
                is_verified: known.is_verified,
                followers: Some(120),
                is_followed: true,
            },
        })
    }

    fn profile_header(handle: &str) -> Header {
        let known = author(handle);
        Header::Profile(Profile {
            identifier: known.identifier,
            name: known.name,
            handle: known.handle,
            avatar: known.avatar,
            banner: None,
            bio: bio("a profile bio"),
            location: None,
            website: None,
            joined_at: None,
            followers: 2604,
            following: 422,
            posts: 10,
            is_verified: true,
            is_protected: false,
            is_followed_by_reader: Some(true),
            is_following_reader: Some(true),
        })
    }

    fn home() -> Surface {
        Surface::Home {
            tab: HomeTab::ForYou,
        }
    }

    fn people() -> Surface {
        Surface::Search {
            query: String::from("calm"),
            tab: SearchTab::People,
        }
    }

    fn profile(handle: &str) -> Surface {
        Surface::Profile {
            handle: handle.to_string(),
            tab: ProfileTab::Posts,
        }
    }

    #[test]
    fn an_author_seen_only_in_a_post_is_known_by_name_handle_and_avatar() {
        let mut cache = Cache::new(home());
        cache.receive(home(), &page(vec![post_entry("1", author("mara"))]), None);
        assert_eq!(
            find(&cache, "mara"),
            Some(Portrait {
                identifier: AuthorIdentifier(String::from("mara-identifier")),
                name: String::from("mara name"),
                handle: String::from("mara"),
                avatar: Some(String::from("https://example.org/mara.png")),
                is_verified: true,
                bio: Vec::new(),
                followers: None,
                following: None,
                is_following_reader: None,
            })
        );
    }

    #[test]
    fn a_handle_is_found_whatever_its_case() {
        let mut cache = Cache::new(home());
        cache.receive(home(), &page(vec![post_entry("1", author("Mara"))]), None);
        assert_eq!(
            find(&cache, "mARA").map(|portrait| portrait.handle),
            Some(String::from("Mara"))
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
            },
        });
        let notifications = Surface::Notifications {
            tab: NotificationsTab::All,
        };
        let mut cache = Cache::new(home());
        cache.receive(home(), &page(vec![reposted]), None);
        cache.receive(notifications, &page(vec![notified]), None);
        for handle in ["quoted", "reposter", "liker"] {
            assert_eq!(
                find(&cache, handle).map(|portrait| portrait.name),
                Some(format!("{handle} name"))
            );
        }
    }

    #[test]
    fn a_person_from_search_adds_the_bio_and_followers() {
        let mut cache = Cache::new(home());
        cache.receive(home(), &page(vec![post_entry("1", author("mara"))]), None);
        cache.receive(people(), &page(vec![person_entry("mara")]), None);
        let portrait = find(&cache, "mara").expect("mara is cached");
        assert_eq!(portrait.bio, bio("a person bio"));
        assert_eq!(portrait.followers, Some(120));
        assert_eq!(portrait.following, None);
        assert_eq!(portrait.is_following_reader, None);
    }

    #[test]
    fn a_visited_profile_is_the_fullest_portrait() {
        let mut cache = Cache::new(home());
        cache.receive(people(), &page(vec![person_entry("mara")]), None);
        cache.receive(
            profile("mara"),
            &page(vec![post_entry("1", author("mara"))]),
            Some(&profile_header("mara")),
        );
        let portrait = find(&cache, "mara").expect("mara is cached");
        assert_eq!(portrait.bio, bio("a profile bio"));
        assert_eq!(portrait.followers, Some(2604));
        assert_eq!(portrait.following, Some(422));
        assert_eq!(portrait.is_following_reader, Some(true));
    }

    #[test]
    fn a_handle_nobody_cached_is_unknown() {
        let mut cache = Cache::new(home());
        cache.receive(home(), &page(vec![post_entry("1", author("mara"))]), None);
        assert_eq!(find(&cache, "stranger"), None);
    }
}
