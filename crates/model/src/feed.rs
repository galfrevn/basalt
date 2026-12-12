use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Entry, Filtered};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum FeedStatus {
    Loading,
    Cached,
    Ready,
    LoadingMore,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Feed {
    pub status: FeedStatus,
    pub entries: Vec<Entry>,
    pub filtered: Vec<Filtered>,
}

impl Default for Feed {
    fn default() -> Self {
        Self {
            status: FeedStatus::Loading,
            entries: Vec::new(),
            filtered: Vec::new(),
        }
    }
}
