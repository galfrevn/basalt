use super::tweet::TweetResults;

#[derive(serde::Deserialize)]
pub(crate) struct WireEntry {
    #[serde(rename = "entryId")]
    pub entry_identifier: String,
    #[serde(default)]
    pub content: Option<WireEntryContent>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "entryType")]
pub(crate) enum WireEntryContent {
    #[serde(rename = "TimelineTimelineItem")]
    Item {
        #[serde(rename = "itemContent", default)]
        item_content: Option<WireItemContent>,
    },
    #[serde(rename = "TimelineTimelineModule")]
    Module {
        #[serde(default)]
        items: Vec<WireModuleItem>,
    },
    #[serde(rename = "TimelineTimelineCursor")]
    Cursor {
        value: String,
        #[serde(rename = "cursorType")]
        cursor_type: String,
    },
}

#[derive(serde::Deserialize)]
pub(crate) struct WireItemContent {
    #[serde(default)]
    pub tweet_results: Option<TweetResults>,
    #[serde(rename = "promotedMetadata", default)]
    pub promoted_metadata: Option<serde::de::IgnoredAny>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireModuleItem {
    #[serde(rename = "entryId")]
    pub entry_identifier: String,
    #[serde(default)]
    pub item: Option<WireModuleItemInner>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireModuleItemInner {
    #[serde(rename = "itemContent", default)]
    pub item_content: Option<WireItemContent>,
}
