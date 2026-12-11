use super::lenient::Lenient;
use super::timeline::WireEntry;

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
    #[serde(default)]
    pub home_timeline_urt: Option<TimelineInstructions>,
}

#[derive(serde::Deserialize)]
pub(crate) struct TimelineInstructions {
    #[serde(default)]
    pub instructions: Vec<Lenient<WireInstruction>>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireInstruction {
    #[serde(rename = "TimelineAddEntries")]
    AddEntries {
        #[serde(default)]
        entries: Vec<Lenient<WireEntry>>,
    },
    #[serde(other)]
    Unknown,
}
