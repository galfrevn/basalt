use std::collections::HashMap;

use basalt_model::{Author, Entry, Person, Portrait, Profile};

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
enum Closeness {
    Handle,
    Name,
    Anywhere,
}

pub fn people(
    sighted: impl Iterator<Item = Person>,
    prefix: &str,
    limit: usize,
    address: impl Fn(&str) -> String,
) -> Vec<Person> {
    let wanted = prefix.trim().trim_start_matches('@').to_lowercase();
    if wanted.is_empty() {
        return Vec::new();
    }
    let mut ranked: Vec<(Closeness, usize, Person)> = Vec::new();
    let mut seen: HashMap<String, usize> = HashMap::new();
    for person in sighted {
        let key = person.handle.to_lowercase();
        if let Some(&position) = seen.get(&key) {
            merge(&mut ranked[position].2, person);
            continue;
        }
        let Some(closeness) = closeness(&key, &person.name.to_lowercase(), &wanted) else {
            continue;
        };
        seen.insert(key, ranked.len());
        ranked.push((closeness, ranked.len(), person));
    }
    ranked.sort_by(|first, second| {
        second
            .2
            .is_followed
            .cmp(&first.2.is_followed)
            .then(first.0.cmp(&second.0))
            .then(first.1.cmp(&second.1))
    });
    ranked
        .into_iter()
        .take(limit)
        .map(|(_, _, person)| Person {
            permalink: address(&person.handle),
            ..person
        })
        .collect()
}

fn closeness(handle: &str, name: &str, wanted: &str) -> Option<Closeness> {
    if handle.starts_with(wanted) {
        return Some(Closeness::Handle);
    }
    if name.split_whitespace().any(|word| word.starts_with(wanted)) {
        return Some(Closeness::Name);
    }
    if handle.contains(wanted) || name.contains(wanted) {
        return Some(Closeness::Anywhere);
    }
    None
}

fn merge(kept: &mut Person, seen: Person) {
    kept.is_followed = kept.is_followed || seen.is_followed;
    kept.follows_reader = kept.follows_reader.or(seen.follows_reader);
    kept.is_verified = kept.is_verified || seen.is_verified;
    kept.avatar = kept.avatar.take().or(seen.avatar);
    kept.followers = kept.followers.or(seen.followers);
    if kept.bio.is_empty() {
        kept.bio = seen.bio;
    }
}

pub fn of_profile(profile: &Profile) -> Person {
    Person {
        identifier: profile.identifier.clone(),
        permalink: String::new(),
        name: profile.name.clone(),
        handle: profile.handle.clone(),
        avatar: profile.avatar.clone(),
        bio: profile.bio.clone(),
        is_verified: profile.is_verified,
        followers: Some(profile.followers),
        is_followed: profile.is_followed_by_reader.unwrap_or_default(),
        follows_reader: profile.is_following_reader,
    }
}

pub fn of_portrait(portrait: &Portrait) -> Person {
    Person {
        identifier: portrait.identifier.clone(),
        permalink: String::new(),
        name: portrait.name.clone(),
        handle: portrait.handle.clone(),
        avatar: portrait.avatar.clone(),
        bio: portrait.bio.clone(),
        is_verified: portrait.is_verified,
        followers: portrait.followers,
        is_followed: false,
        follows_reader: portrait.is_following_reader,
    }
}

fn of_author(author: &Author) -> Person {
    Person {
        identifier: author.identifier.clone(),
        permalink: String::new(),
        name: author.name.clone(),
        handle: author.handle.clone(),
        avatar: author.avatar.clone(),
        bio: Vec::new(),
        is_verified: author.is_verified,
        followers: None,
        is_followed: false,
        follows_reader: None,
    }
}

pub fn in_entry(entry: &Entry) -> Vec<Person> {
    match entry {
        Entry::Post(entry) => entry
            .post
            .quote
            .iter()
            .map(|quote| of_author(&quote.author))
            .chain(entry.reposted_by.iter().map(of_author))
            .chain([of_author(&entry.post.author)])
            .collect(),
        Entry::Person(entry) => vec![entry.person.clone()],
        Entry::Notification(entry) => entry
            .notification
            .people
            .iter()
            .map(of_author)
            .chain(
                entry
                    .notification
                    .post
                    .iter()
                    .map(|post| of_author(&post.author)),
            )
            .collect(),
        Entry::List(_) | Entry::Visit(_) | Entry::Hidden(_) => Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::AuthorIdentifier;

    use super::*;

    fn address(handle: &str) -> String {
        format!("https://example.test/{handle}")
    }

    fn person(name: &str, handle: &str) -> Person {
        Person {
            identifier: AuthorIdentifier(String::from(handle)),
            permalink: String::new(),
            name: String::from(name),
            handle: String::from(handle),
            avatar: None,
            bio: Vec::new(),
            is_verified: false,
            followers: None,
            is_followed: false,
            follows_reader: None,
        }
    }

    fn followed(name: &str, handle: &str) -> Person {
        Person {
            is_followed: true,
            ..person(name, handle)
        }
    }

    fn handles(found: &[Person]) -> Vec<&str> {
        found.iter().map(|person| person.handle.as_str()).collect()
    }

    #[test]
    fn a_prefix_finds_people_by_handle_and_by_name() {
        let sighted = [
            person("Mara Ellison", "ellison"),
            person("Noor Haddad", "noorhaddad"),
            person("Mateo Ortega", "mateo"),
        ];
        let found = people(sighted.into_iter(), "ma", 10, address);
        assert_eq!(handles(&found), vec!["mateo", "ellison"]);
    }

    #[test]
    fn every_person_found_carries_the_address_of_their_profile() {
        let found = people(
            [person("Mara Ellison", "maraellison")].into_iter(),
            "ma",
            10,
            address,
        );
        assert_eq!(found[0].permalink, "https://example.test/maraellison");
    }

    #[test]
    fn the_sign_the_reader_types_is_not_part_of_the_handle() {
        let found = people(
            [person("Mara Ellison", "maraellison")].into_iter(),
            "@mar",
            10,
            address,
        );
        assert_eq!(handles(&found), vec!["maraellison"]);
    }

    #[test]
    fn people_the_reader_follows_come_first() {
        let sighted = [
            person("Mateo Ortega", "mateo"),
            followed("Maya Arden", "mayaarden"),
        ];
        let found = people(sighted.into_iter(), "ma", 10, address);
        assert_eq!(handles(&found), vec!["mayaarden", "mateo"]);
    }

    #[test]
    fn a_person_seen_twice_is_listed_once_and_keeps_what_each_sighting_knew() {
        let sighted = [
            person("Mara Ellison", "maraellison"),
            Person {
                follows_reader: Some(true),
                is_followed: true,
                ..person("Mara Ellison", "MaraEllison")
            },
        ];
        let found = people(sighted.into_iter(), "mara", 10, address);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].follows_reader, Some(true));
        assert!(found[0].is_followed);
    }

    #[test]
    fn the_limit_holds_the_list_to_what_the_palette_shows() {
        let sighted = [
            person("Mara Ellison", "maraellison"),
            person("Mateo Ortega", "mateo"),
            person("Maya Arden", "mayaarden"),
        ];
        assert_eq!(people(sighted.into_iter(), "ma", 2, address).len(), 2);
    }

    #[test]
    fn an_empty_prefix_lists_nobody() {
        assert!(
            people(
                [person("Mara Ellison", "maraellison")].into_iter(),
                " ",
                10,
                address
            )
            .is_empty()
        );
    }

    #[test]
    fn a_word_inside_a_handle_still_finds_the_person() {
        let found = people(
            [person("Noor Haddad", "the_mara")].into_iter(),
            "mara",
            10,
            address,
        );
        assert_eq!(handles(&found), vec!["the_mara"]);
    }
}
