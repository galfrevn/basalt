use super::lenient::Lenient;
use super::timeline::WireCursorType;
use super::tweet::TweetResults;
use super::user::WireUserResults;

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsResponse {
    #[serde(default)]
    pub data: Option<NotificationsData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsData {
    #[serde(default)]
    pub viewer_v2: Option<NotificationsViewer>,
}

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsViewer {
    #[serde(default)]
    pub user_results: Option<NotificationsViewerResults>,
}

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsViewerResults {
    #[serde(default)]
    pub result: Option<NotificationsViewerUser>,
}

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsViewerUser {
    #[serde(default)]
    pub notification_timeline: Option<NotificationsTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsTimeline {
    #[serde(default)]
    pub timeline: Option<NotificationsInstructions>,
}

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsInstructions {
    #[serde(default)]
    pub instructions: Vec<Lenient<NotificationsInstruction>>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum NotificationsInstruction {
    #[serde(rename = "TimelineAddEntries")]
    AddEntries {
        #[serde(default)]
        entries: Vec<Lenient<NotificationsEntry>>,
    },
    #[serde(rename = "TimelineMarkEntriesUnreadGreaterThanSortIndex")]
    MarkUnreadAbove {
        #[serde(default)]
        sort_index: String,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct NotificationsEntry {
    #[serde(rename = "entry_id")]
    pub identifier: String,
    pub content: NotificationsEntryContent,
    #[serde(default)]
    pub sort_index: String,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum NotificationsEntryContent {
    #[serde(rename = "TimelineTimelineItem")]
    Item {
        content: NotificationsItemContent,
        #[serde(default)]
        client_event_info: Option<NotificationsEvent>,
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
pub(crate) struct NotificationsEvent {
    #[serde(default)]
    pub element: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum NotificationsItemContent {
    #[serde(rename = "TimelineNotification")]
    Notification(Box<WireNotification>),
    #[serde(rename = "TimelineTweet")]
    Tweet { tweet_results: TweetResults },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNotification {
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub rich_message: Option<WireRichText>,
    #[serde(default)]
    pub template: Option<WireNotificationTemplate>,
    #[serde(default)]
    pub timestamp_ms: Option<String>,
    #[serde(default)]
    pub url: Option<WireNotificationUrl>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireRichText {
    #[serde(default)]
    pub text: String,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNotificationTemplate {
    #[serde(default)]
    pub from_users: Vec<Lenient<WireUserReference>>,
    #[serde(default)]
    pub target_objects: Vec<Lenient<WireTargetReference>>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireUserReference {
    #[serde(default)]
    pub id_results: Option<WireUserResults>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTargetReference {
    #[serde(default)]
    pub id_results: Option<TweetResults>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNotificationUrl {
    #[serde(default)]
    pub url: Option<String>,
}
