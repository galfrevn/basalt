use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, Post};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Visit {
    Post { post: Post },
    Article { post: Post, parts: u32 },
    Profile { author: Author },
    Search { query: String },
}
