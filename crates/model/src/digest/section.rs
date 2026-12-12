use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::PostEntry;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum DigestSectionKind {
    Closely,
    Topics,
    Discussed,
    Links,
    Media,
    Rest,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DigestSection {
    pub kind: DigestSectionKind,
    pub entries: Vec<PostEntry>,
}
