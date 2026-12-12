use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::List;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum ListSectionKind {
    Yours,
    Suggested,
    Other,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ListSection {
    pub kind: ListSectionKind,
    pub title: Option<String>,
    pub lists: Vec<List>,
}
