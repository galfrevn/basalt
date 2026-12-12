use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum AssistantFailure {
    ConsentRequired { address: String },
    MissingKey,
    MissingModel,
    InvalidKey,
    InvalidAddress,
    NothingToRead,
    Unreachable,
    TimedOut,
    Unauthorized,
    RateLimited,
    Rejected { status: u16 },
    Malformed,
    Interrupted,
    Keychain,
}
