use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Inline {
    Text { text: String },
    Emphasis { text: String },
    Strong { text: String },
    Code { text: String },
    Link { text: String, target: String },
}
