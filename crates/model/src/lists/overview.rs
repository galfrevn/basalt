use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::ListSection;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ListsOverview {
    pub sections: Vec<ListSection>,
}
