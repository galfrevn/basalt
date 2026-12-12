use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{EntryIdentifier, List};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ListEntry {
    pub identifier: EntryIdentifier,
    pub list: List,
    pub section: Option<String>,
}
