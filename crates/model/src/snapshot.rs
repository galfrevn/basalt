use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Feed, Header, Preferences, Session, Surface};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Snapshot {
    pub session: Session,
    pub surface: Surface,
    pub header: Option<Header>,
    pub viewer: Option<String>,
    pub feed: Feed,
    pub preferences: Preferences,
}
