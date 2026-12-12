use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{EntryIdentifier, Surface, Visit};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct VisitEntry {
    pub identifier: EntryIdentifier,
    pub visited_at: String,
    pub surface: Surface,
    pub visit: Visit,
}
