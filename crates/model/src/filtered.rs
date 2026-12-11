use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Entry, Reason};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Filtered {
    pub entry: Entry,
    pub reason: Reason,
}
