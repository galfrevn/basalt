use serde::de::DeserializeOwned;

use super::entities::WireEntitySet;
use super::instructions::WireInstructions;
use super::lenient::Lenient;
use super::timeline::WireCursorType;
use super::user::WireUser;

#[derive(serde::Deserialize)]
#[serde(bound = "Item: DeserializeOwned")]
pub(crate) struct SearchResponse<Item> {
    #[serde(default)]
    pub data: Option<SearchData<Item>>,
}

#[derive(serde::Deserialize)]
#[serde(bound = "Item: DeserializeOwned")]
pub(crate) struct SearchData<Item> {
    #[serde(default)]
    pub search_by_raw_query: Option<SearchQuery<Item>>,
}

#[derive(serde::Deserialize)]
#[serde(bound = "Item: DeserializeOwned")]
pub(crate) struct SearchQuery<Item> {
    #[serde(default)]
    pub search_timeline: Option<SearchTimeline<Item>>,
}

#[derive(serde::Deserialize)]
#[serde(bound = "Item: DeserializeOwned")]
pub(crate) struct SearchTimeline<Item> {
    #[serde(default)]
    pub timeline: Option<WireInstructions<Item>>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WirePersonEntry {
    pub content: WirePersonEntryContent,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WirePersonEntryContent {
    #[serde(rename = "TimelineTimelineItem")]
    Item { content: Lenient<WirePersonItem> },
    #[serde(rename = "TimelineTimelineCursor")]
    Cursor {
        value: String,
        cursor_type: WireCursorType,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WirePersonItem {
    #[serde(rename = "TimelineUser")]
    User {
        user_results: Box<WirePersonResults>,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WirePersonResults {
    #[serde(default)]
    pub result: Option<WirePerson>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WirePerson {
    #[serde(flatten)]
    pub user: WireUser,
    #[serde(default)]
    pub profile_bio: Option<WireBio>,
    #[serde(default)]
    pub relationship_perspectives: Option<WirePerspectives>,
    #[serde(default)]
    pub relationship_counts: Option<WireRelationshipCounts>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBio {
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub entities: Option<WireBioEntities>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBioEntities {
    #[serde(default)]
    pub description: Option<WireEntitySet>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WirePerspectives {
    #[serde(default)]
    pub following: bool,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireRelationshipCounts {
    #[serde(default)]
    pub followers: Option<u32>,
}
