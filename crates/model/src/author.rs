use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct AuthorIdentifier(pub String);

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Author {
    pub identifier: AuthorIdentifier,
    pub name: String,
    pub handle: String,
    pub avatar: Option<String>,
    pub is_verified: bool,
}
