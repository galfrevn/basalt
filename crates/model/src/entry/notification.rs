use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{EntryIdentifier, Notification};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NotificationEntry {
    pub identifier: EntryIdentifier,
    pub notification: Notification,
}
