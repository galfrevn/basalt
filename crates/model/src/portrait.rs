use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, AuthorIdentifier, Fragment, Profile};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Portrait {
    pub identifier: AuthorIdentifier,
    pub name: String,
    pub handle: String,
    pub avatar: Option<String>,
    pub banner: Option<String>,
    pub is_verified: bool,
    pub bio: Vec<Fragment>,
    pub location: Option<String>,
    pub followers: Option<u32>,
    pub following: Option<u32>,
    pub is_following_reader: Option<bool>,
}

impl From<&Profile> for Portrait {
    fn from(profile: &Profile) -> Self {
        Self {
            identifier: profile.identifier.clone(),
            name: profile.name.clone(),
            handle: profile.handle.clone(),
            avatar: profile.avatar.clone(),
            banner: profile.banner.clone(),
            is_verified: profile.is_verified,
            bio: profile.bio.clone(),
            location: profile.location.clone(),
            followers: Some(profile.followers),
            following: Some(profile.following),
            is_following_reader: profile.is_following_reader,
        }
    }
}

impl From<&Author> for Portrait {
    fn from(author: &Author) -> Self {
        Self {
            identifier: author.identifier.clone(),
            name: author.name.clone(),
            handle: author.handle.clone(),
            avatar: author.avatar.clone(),
            banner: None,
            is_verified: author.is_verified,
            bio: Vec::new(),
            location: None,
            followers: None,
            following: None,
            is_following_reader: None,
        }
    }
}
