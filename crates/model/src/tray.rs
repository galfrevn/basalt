use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Fragment, NotificationIdentifier, NotificationKind};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TrayNotification {
    pub identifier: NotificationIdentifier,
    pub kind: NotificationKind,
    pub message: Vec<Fragment>,
    pub names: Vec<String>,
    pub created_at: String,
    pub is_unread: bool,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct Tray {
    pub notifications: Vec<TrayNotification>,
    pub new_posts: u32,
    pub missed: Option<u32>,
    #[ts(type = "number | null")]
    pub paused_until: Option<u64>,
}
