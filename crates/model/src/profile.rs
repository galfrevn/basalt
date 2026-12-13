use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{AuthorIdentifier, Fragment, Website};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Profile {
    pub identifier: AuthorIdentifier,
    pub name: String,
    pub handle: String,
    pub permalink: String,
    pub avatar: Option<String>,
    pub banner: Option<String>,
    pub bio: Vec<Fragment>,
    pub location: Option<String>,
    pub website: Option<Website>,
    pub joined_at: Option<String>,
    pub followers: u32,
    pub following: u32,
    pub posts: u32,
    pub media_posts: u32,
    pub is_verified: bool,
    pub is_protected: bool,
    pub is_followed_by_reader: Option<bool>,
    pub is_following_reader: Option<bool>,
}
