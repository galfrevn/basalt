use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Trend {
    pub name: String,
    pub context: Option<String>,
    pub post_count: Option<String>,
    pub query: String,
}
