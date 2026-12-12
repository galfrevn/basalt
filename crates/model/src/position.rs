use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::EntryIdentifier;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Position {
    pub identifier: EntryIdentifier,
    pub offset: i32,
}
