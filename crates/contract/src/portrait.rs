use basalt_model::Portrait;
use serde::Deserialize;
use serde::de::DeserializeOwned;
use serde_json::{Map, Value};

use crate::person::bio_of;
use crate::post::build_author;
use crate::wire::user::{
    WireBio, WireLocation, WirePerspectives, WireRelationshipCounts, WireUser,
};

const KIND: &str = "__typename";
const USER: &str = "User";

pub(crate) fn read_portraits(body: &str) -> Vec<Portrait> {
    let Ok(response) = serde_json::from_str::<Value>(body) else {
        return Vec::new();
    };
    let mut portraits = Vec::new();
    collect(&response, &mut portraits);
    portraits
}

fn collect(value: &Value, portraits: &mut Vec<Portrait>) {
    match value {
        Value::Object(fields) => {
            if fields.get(KIND).and_then(Value::as_str) == Some(USER) {
                portraits.extend(build_portrait(value, fields));
            }
            for child in fields.values() {
                collect(child, portraits);
            }
        }
        Value::Array(items) => {
            for item in items {
                collect(item, portraits);
            }
        }
        _ => {}
    }
}

fn build_portrait(user: &Value, fields: &Map<String, Value>) -> Option<Portrait> {
    let author = build_author(&WireUser::deserialize(user).ok()?)?;
    let bio = field::<WireBio>(fields, "profile_bio");
    let counts = field::<WireRelationshipCounts>(fields, "relationship_counts");
    let perspectives = field::<WirePerspectives>(fields, "relationship_perspectives");
    Some(Portrait {
        identifier: author.identifier,
        name: author.name,
        handle: author.handle,
        avatar: author.avatar,
        banner: None,
        is_verified: author.is_verified,
        bio: bio.as_ref().map(bio_of).unwrap_or_default(),
        location: field::<WireLocation>(fields, "location")
            .map(|location| location.location.trim().to_owned())
            .filter(|location| !location.is_empty()),
        followers: counts.as_ref().and_then(|counts| counts.followers),
        following: counts.as_ref().and_then(|counts| counts.following),
        is_following_reader: perspectives
            .and_then(|perspectives| perspectives.followed_by)
            .or_else(|| field(fields, "is_followed_by")),
    })
}

fn field<Wire: DeserializeOwned>(fields: &Map<String, Value>, key: &str) -> Option<Wire> {
    Wire::deserialize(fields.get(key)?).ok()
}
