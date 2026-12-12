use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{EntryIdentifier, Position};

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct Reading {
    pub positions: Vec<Position>,
    pub seen: Option<EntryIdentifier>,
}
