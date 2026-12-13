use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::PostIdentifier;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum HomeTab {
    ForYou,
    Following,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum ProfileTab {
    Posts,
    Replies,
    Media,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum SearchTab {
    Top,
    Latest,
    People,
    Media,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum NotificationsTab {
    All,
    Mentions,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum MentionsFilter {
    #[default]
    Everyone,
    Author {
        handle: String,
    },
}

impl MentionsFilter {
    pub fn author(&self) -> Option<&str> {
        match self {
            Self::Everyone => None,
            Self::Author { handle } => Some(handle),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Surface {
    Home {
        tab: HomeTab,
    },
    Profile {
        handle: String,
        tab: ProfileTab,
    },
    Post {
        identifier: PostIdentifier,
    },
    Search {
        query: String,
        tab: SearchTab,
    },
    Notifications {
        tab: NotificationsTab,
        #[serde(default)]
        mentions: MentionsFilter,
    },
    Bookmarks,
    Lists,
    List {
        identifier: String,
    },
    History,
}

impl Surface {
    pub fn notifications(tab: NotificationsTab) -> Self {
        Self::Notifications {
            tab,
            mentions: MentionsFilter::Everyone,
        }
    }
}

impl Default for Surface {
    fn default() -> Self {
        Self::Home {
            tab: HomeTab::ForYou,
        }
    }
}
