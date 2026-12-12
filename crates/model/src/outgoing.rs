use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Delivery, EntryIdentifier};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Outgoing {
    pub entry: EntryIdentifier,
    pub delivery: Delivery,
}
