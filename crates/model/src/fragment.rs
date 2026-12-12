use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Fragment {
    Text {
        text: String,
    },
    Code {
        text: String,
    },
    CodeBlock {
        language: Option<String>,
        text: String,
    },
    Link {
        label: String,
        target: String,
    },
    Mention {
        handle: String,
        target: String,
    },
    Tag {
        label: String,
        target: String,
    },
}
