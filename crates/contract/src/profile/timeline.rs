use basalt_model::{Cursor, Entry, Page};

use crate::address::operation;
use crate::entry::build_entries;
use crate::error::ContractError;
use crate::wire::profile::{ProfileResponse, WireDirection, WireProfileInstruction};
use crate::wire::timeline::{WireCursorType, WireEntry, WireEntryContent};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct UserTimeline {
    pub page: Page,
    pub pinned: Option<Entry>,
}

pub fn read_user_timeline(
    address: &str,
    body: &str,
) -> Result<Option<UserTimeline>, ContractError> {
    read_timeline(
        operation(address).and_then(|(_, request)| request.cursor()),
        body,
    )
}

pub(crate) fn read_timeline(
    cursor: Option<Cursor>,
    body: &str,
) -> Result<Option<UserTimeline>, ContractError> {
    let response: ProfileResponse = serde_json::from_str(body)?;
    let Some(timeline) = response
        .user()
        .and_then(|user| user.timeline)
        .and_then(|timeline| timeline.timeline)
    else {
        return Ok(None);
    };
    let mut read = UserTimeline {
        page: Page {
            requested: cursor,
            is_placeholder: false,
            ..Page::default()
        },
        pinned: None,
    };
    let mut ended = Vec::new();
    for instruction in timeline
        .instructions
        .into_iter()
        .filter_map(|instruction| instruction.0)
    {
        match instruction {
            WireProfileInstruction::AddEntries { entries } => {
                for entry in entries.into_iter().filter_map(|entry| entry.0) {
                    place(&mut read.page, &entry);
                }
            }
            WireProfileInstruction::PinEntry { entry } => {
                read.pinned = entry
                    .0
                    .as_ref()
                    .and_then(|entry| build_entries(entry).into_iter().next());
            }
            WireProfileInstruction::Terminate { direction } => ended.push(direction),
            WireProfileInstruction::Unknown => {}
        }
    }
    for direction in ended {
        match direction {
            WireDirection::Top => read.page.top = None,
            WireDirection::Bottom => read.page.bottom = None,
            WireDirection::Other => {}
        }
    }
    Ok(Some(read))
}

fn place(page: &mut Page, entry: &WireEntry) {
    match &entry.content {
        WireEntryContent::Cursor { value, cursor_type } => match cursor_type {
            WireCursorType::Top => page.top = Some(Cursor(value.clone())),
            WireCursorType::Bottom => page.bottom = Some(Cursor(value.clone())),
            WireCursorType::Other => {}
        },
        _ => page.entries.extend(build_entries(entry)),
    }
}
