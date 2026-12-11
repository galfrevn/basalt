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
#[allow(clippy::enum_variant_names)]
pub(crate) enum WireEntryContent {
    #[serde(rename = "TimelineTimelineItem")]
    TimelineItem {
        #[serde(rename = "itemContent", default)]
        item_content: Option<WireItemContent>,
    },
    #[serde(rename = "TimelineTimelineModule")]
    TimelineModule {
        #[serde(default)]
        items: Vec<WireModuleItem>,
    },
    #[serde(rename = "TimelineTimelineCursor")]
    TimelineCursor {
        value: String,
        #[serde(rename = "cursorType")]
        cursor_type: String,
    },
}

#[derive(serde::Deserialize)]
pub(crate) struct WireItemContent {
    #[serde(rename = "itemType", default)]
    #[allow(dead_code)]
    pub item_type: Option<String>,
    #[serde(default)]
    pub tweet_results: Option<TweetResults>,
    #[serde(rename = "promotedMetadata", default)]
    pub promoted_metadata: Option<serde_json::Value>,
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

#[derive(serde::Deserialize)]
pub(crate) struct AddEntriesInstruction {
    #[serde(default)]
    pub entries: Vec<WireEntry>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ReplaceEntryInstruction {
    pub entry: WireEntry,
}
