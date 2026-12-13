mod kind;
mod page;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, Fragment, Post};

pub use kind::NotificationKind;
pub use page::NotificationPage;

#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct NotificationIdentifier(pub String);

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Notification {
    pub identifier: NotificationIdentifier,
    pub kind: NotificationKind,
    pub people: Vec<Author>,
    pub people_count: u32,
    pub message: Vec<Fragment>,
    pub created_at: String,
    pub post: Option<Post>,
    pub target: Option<String>,
    pub sort_index: String,
    pub is_unread: bool,
}
