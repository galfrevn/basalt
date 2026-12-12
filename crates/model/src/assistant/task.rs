use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{HomeTab, PostIdentifier};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum AssistantTask {
    Explain { post: PostIdentifier },
    Summarize { post: PostIdentifier },
    Translate { post: PostIdentifier },
    Missed { tab: HomeTab },
}
