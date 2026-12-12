use super::response::TimelineInstructions;

#[derive(serde::Deserialize)]
pub(crate) struct HomeResponse {
    #[serde(default)]
    pub data: Option<HomeData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct HomeData {
    #[serde(default)]
    pub home: Option<HomeTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct HomeTimeline {
    #[serde(default)]
    pub home_timeline_urt: Option<TimelineInstructions>,
}
