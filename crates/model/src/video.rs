use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Video {
    pub source: String,
    #[serde(default)]
    pub variants: Vec<String>,
    pub poster: String,
    pub width: u32,
    pub height: u32,
    pub duration_seconds: Option<u32>,
    pub is_looping: bool,
}
