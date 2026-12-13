use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::PostIdentifier;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Action {
    Like {
        identifier: PostIdentifier,
    },
    Unlike {
        identifier: PostIdentifier,
    },
    Repost {
        identifier: PostIdentifier,
    },
    UndoRepost {
        identifier: PostIdentifier,
    },
    Bookmark {
        identifier: PostIdentifier,
    },
    RemoveBookmark {
        identifier: PostIdentifier,
    },
    Reply {
        identifier: PostIdentifier,
        text: String,
    },
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum ActionKind {
    Like,
    Unlike,
    Repost,
    UndoRepost,
    Bookmark,
    RemoveBookmark,
    Reply,
}

impl Action {
    pub fn identifier(&self) -> &PostIdentifier {
        match self {
            Self::Like { identifier }
            | Self::Unlike { identifier }
            | Self::Repost { identifier }
            | Self::UndoRepost { identifier }
            | Self::Bookmark { identifier }
            | Self::RemoveBookmark { identifier }
            | Self::Reply { identifier, .. } => identifier,
        }
    }

    pub fn kind(&self) -> ActionKind {
        match self {
            Self::Like { .. } => ActionKind::Like,
            Self::Unlike { .. } => ActionKind::Unlike,
            Self::Repost { .. } => ActionKind::Repost,
            Self::UndoRepost { .. } => ActionKind::UndoRepost,
            Self::Bookmark { .. } => ActionKind::Bookmark,
            Self::RemoveBookmark { .. } => ActionKind::RemoveBookmark,
            Self::Reply { .. } => ActionKind::Reply,
        }
    }
}
