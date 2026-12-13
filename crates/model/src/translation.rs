use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::PostIdentifier;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum TranslationPhase {
    Translating,
    Shown,
    Original,
    Failed,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Translation {
    pub post: PostIdentifier,
    pub source: Option<String>,
    pub text: String,
    pub phase: TranslationPhase,
}
