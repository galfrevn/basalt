use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{EntryIdentifier, Person};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PersonEntry {
    pub identifier: EntryIdentifier,
    pub person: Person,
}
