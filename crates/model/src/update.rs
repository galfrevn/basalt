use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::Change;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Update {
    pub base: u32,
    pub revision: u32,
    pub changes: Vec<Change>,
}
