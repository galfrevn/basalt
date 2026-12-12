use super::lenient::Lenient;
use super::timeline::WireEntry;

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
