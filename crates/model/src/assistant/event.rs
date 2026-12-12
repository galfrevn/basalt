use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::AssistantFailure;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum AssistantEvent {
    Text { text: String },
    Finished,
    Failed { failure: AssistantFailure },
}
