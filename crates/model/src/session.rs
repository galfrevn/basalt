use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Session {
    Starting,
    Resuming,
    SignedOut,
    SigningIn,
    SignedIn,
    Expired,
}
