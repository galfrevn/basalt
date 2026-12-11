#[derive(serde::Deserialize)]
pub(crate) struct TimelineResponse {
    #[serde(default)]
    pub data: Option<TimelineData>,
}

#[derive(serde::Deserialize)]
pub(crate) struct TimelineData {
    #[serde(default)]
    pub home: Option<TimelineHome>,
}

#[derive(serde::Deserialize)]
pub(crate) struct TimelineHome {
    #[serde(rename = "home_timeline_urt", default)]
    pub home_timeline_urt: Option<TimelineUrt>,
}

#[derive(serde::Deserialize)]
pub(crate) struct TimelineUrt {
    #[serde(default)]
    pub instructions: Vec<serde_json::Value>,
}
