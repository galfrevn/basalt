use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::Surface;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Destination {
    Window,
    Screen { surface: Surface },
    Digest,
}
