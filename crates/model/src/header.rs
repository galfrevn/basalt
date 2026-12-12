use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{List, Profile};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Header {
    Profile(Profile),
    List(List),
}
