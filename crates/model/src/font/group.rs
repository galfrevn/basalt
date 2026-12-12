use serde::Serialize;
use ts_rs::TS;

use super::FontChoice;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FontGroup {
    pub curated: Vec<FontChoice>,
    pub installed: Vec<String>,
}
