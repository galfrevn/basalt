use basalt_model::{Fragment, Person};

use crate::entities::Entities;
use crate::post::build_author;
use crate::text::{fragments, person_address};
use crate::wire::search::WirePerson;
use crate::wire::user::WireBio;

pub(crate) fn build_person(person: &WirePerson) -> Option<Person> {
    let author = build_author(&person.user)?;
    Some(Person {
        identifier: author.identifier,
        name: author.name,
        permalink: person_address(&author.handle),
        handle: author.handle,
        avatar: author.avatar,
        bio: person.profile_bio.as_ref().map(bio_of).unwrap_or_default(),
        is_verified: author.is_verified,
        followers: person
            .relationship_counts
            .as_ref()
            .and_then(|counts| counts.followers),
        is_followed: person
            .relationship_perspectives
            .as_ref()
            .is_some_and(|perspectives| perspectives.following),
        follows_reader: person
            .relationship_perspectives
            .as_ref()
            .and_then(|perspectives| perspectives.followed_by),
    })
}

pub(crate) fn bio_of(bio: &WireBio) -> Vec<Fragment> {
    let entities = bio
        .entities
        .as_ref()
        .and_then(|entities| entities.description.as_ref())
        .map(|set| Entities {
            links: &set.urls,
            mentions: &set.user_mentions,
            tags: &set.hashtags,
            hidden: Vec::new(),
        })
        .unwrap_or_default();
    fragments(&bio.description, &entities, None)
}
