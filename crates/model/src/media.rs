use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Photo, Video};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Media {
    Photo(Photo),
    Video(Video),
}
