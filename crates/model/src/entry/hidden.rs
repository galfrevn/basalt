use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Entry, EntryIdentifier, Reason};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct HiddenEntry {
    pub identifier: EntryIdentifier,
    pub entry: Box<Entry>,
    pub reason: Reason,
}
