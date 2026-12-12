use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Reason {
    Hidden,
    Muted,
    Promoted,
    Bait { phrase: String },
    Word { word: String, source: String },
}
