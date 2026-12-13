use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{AuthorIdentifier, Fragment};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Person {
    pub identifier: AuthorIdentifier,
    pub name: String,
    pub handle: String,
    pub permalink: String,
    pub avatar: Option<String>,
    pub bio: Vec<Fragment>,
    pub is_verified: bool,
    pub followers: Option<u32>,
    pub is_followed: bool,
    pub follows_reader: Option<bool>,
}
