use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::EntryIdentifier;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FindRange {
    pub start: u32,
    pub end: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FindMatch {
    pub entry: EntryIdentifier,
    pub ranges: Vec<FindRange>,
    pub quoted: Vec<FindRange>,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Found {
    pub loaded: u32,
    pub matches: Vec<FindMatch>,
}
