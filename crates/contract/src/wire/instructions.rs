use serde::de::DeserializeOwned;

use super::lenient::Lenient;

#[derive(serde::Deserialize)]
#[serde(bound = "Item: DeserializeOwned")]
pub(crate) struct WireInstructions<Item> {
    #[serde(default)]
    instructions: Vec<Lenient<WireEntryInstruction<Item>>>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename", bound = "Item: DeserializeOwned")]
enum WireEntryInstruction<Item> {
    #[serde(rename = "TimelineAddEntries")]
    AddEntries {
        #[serde(default)]
        entries: Vec<Lenient<Item>>,
    },
    #[serde(rename = "TimelineReplaceEntry")]
    ReplaceEntry { entry: Lenient<Item> },
    #[serde(other)]
    Unknown,
}

impl<Item> WireInstructions<Item> {
    pub(crate) fn into_entries(self) -> impl Iterator<Item = Item> {
        self.instructions
            .into_iter()
            .filter_map(|instruction| instruction.0)
            .flat_map(|instruction| match instruction {
                WireEntryInstruction::AddEntries { entries } => entries,
                WireEntryInstruction::ReplaceEntry { entry } => vec![entry],
                WireEntryInstruction::Unknown => Vec::new(),
            })
            .filter_map(|entry| entry.0)
    }
}
