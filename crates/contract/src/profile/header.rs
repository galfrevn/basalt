use basalt_model::{AuthorIdentifier, Fragment, Profile, Website};

use crate::date::format_milliseconds;
use crate::entities::Entities;
use crate::error::ContractError;
use crate::text::{fragments, person_address};
use crate::wire::profile::{ProfileResponse, WireBio, WireProfile};

const AVATAR_SIZE: &str = "_400x400.";
const BANNER_SIZE: &str = "/1500x500";

pub fn read_profile(body: &str) -> Result<Option<Profile>, ContractError> {
    let response: ProfileResponse = serde_json::from_str(body)?;
    Ok(response.user().as_ref().and_then(build_profile))
}

fn build_profile(user: &WireProfile) -> Option<Profile> {
    let core = user.core.as_ref()?;
    let counts = user.relationship_counts.as_ref()?;
    let perspectives = user.relationship_perspectives.as_ref();
    let handle = core.screen_name.clone()?;
    Some(Profile {
        identifier: AuthorIdentifier(user.identifier.clone()?),
        name: core.name.clone()?,
        permalink: person_address(&handle),
        handle,
        avatar: user
            .avatar
            .as_ref()
            .and_then(|avatar| avatar.image_url.as_deref())
            .map(|address| address.replace("_normal.", AVATAR_SIZE)),
        banner: user
            .banner
            .as_ref()
            .and_then(|banner| banner.image_url.as_deref())
            .map(|address| format!("{address}{BANNER_SIZE}")),
        bio: user.profile_bio.as_ref().map(bio_of).unwrap_or_default(),
        location: user
            .location
            .as_ref()
            .map(|location| location.location.trim())
            .filter(|location| !location.is_empty())
            .map(String::from),
        website: website_of(user.profile_bio.as_ref()),
        joined_at: core.created_at_ms.and_then(format_milliseconds),
        followers: counts.followers,
        following: counts.following,
        posts: user
            .tweet_counts
            .as_ref()
            .map_or(0, |tweet_counts| tweet_counts.tweets),
        media_posts: user
            .tweet_counts
            .as_ref()
            .map_or(0, |tweet_counts| tweet_counts.media_tweets),
        is_verified: user
            .verification
            .as_ref()
            .is_some_and(|verification| verification.is_blue_verified),
        is_protected: user
            .privacy
            .as_ref()
            .is_some_and(|privacy| privacy.protected),
        is_followed_by_reader: perspectives.and_then(|perspectives| perspectives.following),
        is_following_reader: perspectives.and_then(|perspectives| perspectives.followed_by),
    })
}

fn bio_of(bio: &WireBio) -> Vec<Fragment> {
    let set = bio
        .entities
        .as_ref()
        .and_then(|entities| entities.description.as_ref())
        .and_then(|description| description.0.as_ref());
    let entities = set
        .map(|set| Entities {
            links: &set.urls,
            mentions: &set.user_mentions,
            tags: &set.hashtags,
            hidden: Vec::new(),
        })
        .unwrap_or_default();
    fragments(&bio.description, &entities, None)
}

fn website_of(bio: Option<&WireBio>) -> Option<Website> {
    let website = bio?
        .entities
        .as_ref()?
        .url
        .as_ref()?
        .0
        .as_ref()?
        .urls
        .first()?;
    Some(Website {
        label: website.display_url.clone(),
        target: website.expanded_url.clone(),
    })
}
