use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::Snapshot;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Published {
    pub revision: u32,
    pub snapshot: Snapshot,
}
