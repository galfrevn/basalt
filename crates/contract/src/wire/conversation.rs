use super::lenient::Lenient;
use super::tweet::TweetResults;

#[derive(serde::Deserialize)]
pub(crate) struct ConversationResponse {
    #[serde(default)]
    pub data: Option<ConversationData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ConversationData {
    #[serde(rename = "threaded_conversation_with_injections_v2", default)]
    pub conversation: Option<ConversationInstructions>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ConversationInstructions {
    #[serde(default)]
    pub instructions: Vec<Lenient<WireConversationInstruction>>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireConversationInstruction {
    #[serde(rename = "TimelineAddEntries")]
    AddEntries {
        #[serde(default)]
        entries: Vec<Lenient<WireConversationEntry>>,
    },
    #[serde(rename = "TimelineAddToModule")]
    AddToModule {
        #[serde(rename = "module_entry_id")]
        module_identifier: String,
        #[serde(default)]
        module_items: Vec<Lenient<WireConversationItem>>,
    },
    #[serde(rename = "TimelineTerminateTimeline")]
    Terminate { direction: WireDirection },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) enum WireDirection {
    Bottom,
    #[serde(other)]
    Other,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireConversationEntry {
    #[serde(rename = "entry_id")]
    pub identifier: String,
    pub content: WireConversationEntryContent,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireConversationEntryContent {
    #[serde(rename = "TimelineTimelineItem")]
    Item { content: WireConversationContent },
    #[serde(rename = "TimelineTimelineModule")]
    Module {
        #[serde(default)]
        items: Vec<Lenient<WireConversationItem>>,
        #[serde(default)]
        client_event_info: Option<WireEventInfo>,
    },
    #[serde(rename = "TimelineTimelineCursor")]
    Cursor {
        value: String,
        cursor_type: WireConversationCursorType,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireConversationItem {
    #[serde(rename = "entry_id")]
    pub identifier: String,
    pub item: WireConversationItemBody,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireConversationItemBody {
    pub content: WireConversationContent,
    #[serde(default)]
    pub client_event_info: Option<WireEventInfo>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireConversationContent {
    #[serde(rename = "TimelineTweet")]
    Tweet {
        tweet_results: TweetResults,
        #[serde(rename = "promotedMetadata", default)]
        promoted_metadata: Option<serde::de::IgnoredAny>,
    },
    #[serde(rename = "TimelineTimelineCursor")]
    Cursor {
        value: String,
        cursor_type: WireConversationCursorType,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) enum WireConversationCursorType {
    Bottom,
    ShowMore,
    ShowMoreThreads,
    ShowMoreThreadsPrompt,
    #[serde(other)]
    Other,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireEventInfo {
    #[serde(default)]
    pub details: Option<WireEventDetails>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireEventDetails {
    #[serde(default)]
    pub conversation_details: Option<WireConversationDetails>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireConversationDetails {
    #[serde(default)]
    pub conversation_section: Option<WireConversationSection>,
}

#[derive(serde::Deserialize)]
pub(crate) enum WireConversationSection {
    LowQuality,
    AbusiveQuality,
    #[serde(other)]
    Other,
}

impl WireEventInfo {
    pub(crate) fn is_lower_quality(&self) -> bool {
        matches!(
            self.details
                .as_ref()
                .and_then(|details| details.conversation_details.as_ref())
                .and_then(|conversation| conversation.conversation_section.as_ref()),
            Some(WireConversationSection::LowQuality | WireConversationSection::AbusiveQuality)
        )
    }
}

#[derive(serde::Deserialize)]
pub(crate) struct PostResponse {
    #[serde(default)]
    pub data: Option<PostData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct PostData {
    #[serde(rename = "tweet_result_by_rest_id", default)]
    pub tweet_results: Option<TweetResults>,
}
