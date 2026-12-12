use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, EntryIdentifier, Line, Post, PostIdentifier};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PostEntry {
    pub identifier: EntryIdentifier,
    pub post: Post,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub reply_to: Option<PostIdentifier>,
    pub reposted_by: Option<Author>,
    pub is_promoted: bool,
    pub is_pinned: bool,
    pub line: Option<Line>,
}
