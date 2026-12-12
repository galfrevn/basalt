use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::EntryIdentifier;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Line {
    pub has_line_above: bool,
    pub has_line_below: bool,
    pub is_focal: bool,
    pub rails: Vec<bool>,
    pub parent: Option<EntryIdentifier>,
    pub ordinal: u32,
    pub replies: u32,
    pub is_collapsed: bool,
    pub has_more: bool,
}
