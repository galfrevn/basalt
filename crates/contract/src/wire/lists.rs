use super::lenient::Lenient;
use super::response::TimelineInstructions;
use super::timeline::WireCursorType;
use super::user::WireUserResults;

#[derive(serde::Deserialize)]
pub(crate) struct ListResponse {
    #[serde(default)]
    pub data: Option<ListData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListData {
    #[serde(default)]
    pub list_by_rest_id_v2: Option<WireList>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListTimelineResponse {
    #[serde(default)]
    pub data: Option<ListTimelineData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListTimelineData {
    #[serde(default)]
    pub list_by_rest_id_v2: Option<ListPosts>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListPosts {
    #[serde(default)]
    pub tweets_timeline: Option<ListPostsTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListPostsTimeline {
    #[serde(default)]
    pub timeline: Option<TimelineInstructions>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsResponse {
    #[serde(default)]
    pub data: Option<ListsData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsData {
    #[serde(default)]
    pub viewer_v2: Option<ListsViewer>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsViewer {
    #[serde(default)]
    pub list_management_timeline: Option<ListsTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsTimeline {
    #[serde(default)]
    pub timeline: Option<ListsInstructions>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsInstructions {
    #[serde(default)]
    pub instructions: Vec<Lenient<ListsInstruction>>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum ListsInstruction {
    #[serde(rename = "TimelineAddEntries")]
    AddEntries {
        #[serde(default)]
        entries: Vec<Lenient<ListsEntry>>,
    },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsEntry {
    #[serde(rename = "entry_id")]
    pub identifier: String,
    pub content: ListsEntryContent,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum ListsEntryContent {
    #[serde(rename = "TimelineTimelineModule")]
    Module {
        #[serde(default)]
        header: Option<ListsHeader>,
        #[serde(default)]
        items: Vec<Lenient<ListsModuleItem>>,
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
pub(crate) struct ListsHeader {
    #[serde(default)]
    pub text: Option<String>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsModuleItem {
    pub item: ListsItemBody,
}

#[derive(serde::Deserialize)]
pub(crate) struct ListsItemBody {
    pub content: ListsItemContent,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum ListsItemContent {
    #[serde(rename = "TimelineTwitterList")]
    List { list: Box<WireList> },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireList {
    #[serde(rename = "rest_id", default)]
    pub identifier: Option<String>,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default)]
    pub custom_banner_media: Option<WireBanner>,
    #[serde(default)]
    pub default_banner_media: Option<WireBanner>,
    #[serde(default)]
    pub member_count: Option<u32>,
    #[serde(default)]
    pub subscriber_count: Option<u32>,
    #[serde(default)]
    pub members_context: Option<String>,
    #[serde(default)]
    pub followers_context: Option<String>,
    #[serde(default)]
    pub facepile_urls: Vec<String>,
    #[serde(default)]
    pub owner_results: Option<WireUserResults>,
    #[serde(default)]
    pub mode: Option<WireAccess>,
    #[serde(default)]
    pub accessibility: Option<WireAccess>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBanner {
    #[serde(default)]
    pub media_info: Option<WireBannerInfo>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBannerInfo {
    #[serde(default)]
    pub original_img_url: Option<String>,
}

#[derive(Clone, Copy, PartialEq, Eq, serde::Deserialize)]
pub(crate) enum WireAccess {
    Public,
    Private,
    #[serde(other)]
    Unknown,
}
