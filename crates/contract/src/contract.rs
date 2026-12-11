use basalt_model::{Cursor, Location, Page, Site};

use crate::address::{self, locate, requested_cursor};
use crate::entry::build_entries;
use crate::error::ContractError;
use crate::wire::response::{TimelineResponse, WireInstruction};
use crate::wire::timeline::{WireCursorType, WireEntry, WireEntryContent};

pub struct Contract;

impl Site for Contract {
    type Error = ContractError;

    fn timeline(&self) -> &str {
        "https://x.com/home"
    }

    fn sign_in(&self) -> &str {
        "https://x.com/i/flow/login"
    }

    fn hook(&self) -> &str {
        include_str!("hook.js")
    }

    fn locate(&self, address: &str) -> Location {
        self::locate(address).unwrap_or(Location::Elsewhere)
    }

    fn read(&self, address: &str, body: &str) -> Result<Option<Page>, Self::Error> {
        if !address::is_timeline_operation(address) {
            return Ok(None);
        }
        let response: TimelineResponse = serde_json::from_str(body)?;
        let Some(timeline) = response
            .data
            .and_then(|data| data.home)
            .and_then(|home| home.home_timeline_urt)
        else {
            return Ok(None);
        };
        let mut page = Page {
            requested: requested_cursor(address).map(Cursor),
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
        Ok(Some(page))
    }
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
