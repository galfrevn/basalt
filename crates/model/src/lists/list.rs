use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::Owner;

#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ListIdentifier(pub String);

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct List {
    pub identifier: ListIdentifier,
    pub name: String,
    pub description: Option<String>,
    pub banner: Option<String>,
    pub members: Option<u32>,
    pub followers: Option<u32>,
    pub member_summary: Option<String>,
    pub follower_summary: Option<String>,
    pub member_avatars: Vec<String>,
    pub owner: Option<Owner>,
    pub is_private: bool,
}
