use super::tweet::TweetResults;

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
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
        #[serde(default)]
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
#[serde(rename_all = "camelCase")]
pub(crate) struct WireItemContent {
    #[allow(dead_code)]
    #[serde(default)]
    pub item_type: Option<String>,
    #[serde(default)]
    pub tweet_results: Option<TweetResults>,
    #[serde(default)]
    pub promoted_metadata: Option<serde_json::Value>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireModuleItem {
    #[serde(rename = "entryId")]
    pub entry_identifier: String,
    #[serde(default)]
    pub item: Option<WireModuleItemInner>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireModuleItemInner {
    #[serde(default)]
    pub item_content: Option<WireItemContent>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct AddEntriesInstruction {
    #[serde(default)]
    pub entries: Vec<WireEntry>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ReplaceEntryInstruction {
    pub entry: WireEntry,
}
