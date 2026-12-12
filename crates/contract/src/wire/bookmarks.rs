use super::response::TimelineInstructions;

#[derive(serde::Deserialize)]
pub(crate) struct BookmarksResponse {
    #[serde(default)]
    pub data: Option<BookmarksData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct BookmarksData {
    #[serde(default)]
    pub bookmark_timeline_v2: Option<BookmarksTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct BookmarksTimeline {
    #[serde(default)]
    pub timeline: Option<TimelineInstructions>,
}
