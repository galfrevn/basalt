use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Feed, Surface};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct KeptFeed {
    pub surface: Surface,
    pub feed: Feed,
    pub title: Option<String>,
    #[ts(type = "number")]
    pub updated_at: u64,
}
