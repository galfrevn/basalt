use super::lenient::Lenient;
use super::tweet::TweetResults;

#[derive(serde::Deserialize)]
pub(crate) struct WireEntry {
    #[serde(rename = "entry_id")]
    pub identifier: String,
    pub content: WireEntryContent,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireEntryContent {
    #[serde(rename = "TimelineTimelineItem")]
    Item { content: WireItemContent },
    #[serde(rename = "TimelineTimelineModule")]
    Module {
        #[serde(default)]
        items: Vec<Lenient<WireModuleItem>>,
    },
    #[serde(rename = "TimelineTimelineCursor")]
    Cursor {
        value: String,
        cursor_type: WireCursorType,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) enum WireCursorType {
    Top,
    Bottom,
    #[serde(other)]
    Other,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireItemContent {
    #[serde(rename = "TimelineTweet")]
    Tweet {
        tweet_results: TweetResults,
        #[serde(rename = "promotedMetadata", default)]
        promoted_metadata: Option<serde::de::IgnoredAny>,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireModuleItem {
    #[serde(rename = "entry_id")]
    pub identifier: String,
    pub item: WireModuleItemBody,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireModuleItemBody {
    pub content: WireItemContent,
}
