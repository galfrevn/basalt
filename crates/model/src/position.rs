use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::PostIdentifier;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Position {
    pub identifier: PostIdentifier,
    pub offset: i32,
}
