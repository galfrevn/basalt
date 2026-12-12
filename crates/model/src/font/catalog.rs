use serde::Serialize;
use ts_rs::TS;

use super::FontGroup;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FontCatalog {
    pub body: FontGroup,
    pub code: FontGroup,
}
