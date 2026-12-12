use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, EntryIdentifier, Line, Post};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PostEntry {
    pub identifier: EntryIdentifier,
    pub post: Post,
    pub reposted_by: Option<Author>,
    pub is_promoted: bool,
    pub is_pinned: bool,
    pub line: Option<Line>,
}
