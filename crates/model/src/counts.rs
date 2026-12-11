use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Counts {
    pub replies: u32,
    pub reposts: u32,
    pub quotes: u32,
    pub likes: u32,
    pub bookmarks: u32,
    pub views: Option<u32>,
}
