use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, Post};

#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct EntryIdentifier(pub String);

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Entry {
    pub identifier: EntryIdentifier,
    pub post: Post,
    pub reposted_by: Option<Author>,
    pub is_promoted: bool,
}
