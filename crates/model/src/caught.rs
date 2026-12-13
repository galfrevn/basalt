use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{EntryIdentifier, HomeTab};

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct DayCounters {
    pub reading_minutes: u32,
    pub posts_read: u32,
    pub filtered: u32,
    pub saved: u32,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CaughtUp {
    pub tab: HomeTab,
    pub entry: EntryIdentifier,
    pub since: String,
    pub counters: DayCounters,
}
