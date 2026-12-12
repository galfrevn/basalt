use basalt_model::{Cursor, Page};

use crate::entry::build_entries;
use crate::request::Request;
use crate::wire::response::{TimelineInstructions, WireInstruction};
use crate::wire::timeline::{WireCursorType, WireEntry, WireEntryContent};

pub(crate) fn page(request: &Request, timeline: TimelineInstructions) -> Page {
    let mut page = Page {
        requested: request.cursor(),
        is_placeholder: false,
        ..Page::default()
    };
    let entries = timeline
        .instructions
        .into_iter()
        .filter_map(|instruction| instruction.0)
        .flat_map(|instruction| match instruction {
            WireInstruction::AddEntries { entries } => entries,
            WireInstruction::Unknown => Vec::new(),
        })
        .filter_map(|entry| entry.0);
    for entry in entries {
        place(&mut page, &entry);
    }
    page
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
