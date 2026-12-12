use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{ActionKind, Delivery, EntryIdentifier, PostIdentifier};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "target", rename_all = "camelCase")]
#[ts(export)]
pub enum Outgoing {
    Reply {
        entry: EntryIdentifier,
        delivery: Delivery,
    },
    Action {
        post: PostIdentifier,
        kind: ActionKind,
        delivery: Delivery,
    },
}
