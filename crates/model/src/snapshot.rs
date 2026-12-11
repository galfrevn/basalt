use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Feed, Preferences, Session};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Snapshot {
    pub session: Session,
    pub feed: Feed,
    pub preferences: Preferences,
}
