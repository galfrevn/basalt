use basalt_model::{Cursor, Page, People};

use crate::entry::build_entries;
use crate::error::ContractError;
use crate::person::build_person;
use crate::wire::search::{
    SearchResponse, WirePersonEntry, WirePersonEntryContent, WirePersonItem,
};
use crate::wire::timeline::{WireCursorType, WireEntry, WireEntryContent};

pub fn read_search_posts(body: &str) -> Result<Page, ContractError> {
    let mut page = Page::default();
    for entry in entries::<WireEntry>(body)? {
        match &entry.content {
            WireEntryContent::Cursor { value, cursor_type } => {
                place_cursor(&mut page.top, &mut page.bottom, value, cursor_type);
            }
            _ => page.entries.extend(build_entries(&entry)),
        }
    }
    Ok(page)
}

pub fn read_search_people(body: &str) -> Result<People, ContractError> {
    let mut people = People::default();
    for entry in entries::<WirePersonEntry>(body)? {
        match entry.content {
            WirePersonEntryContent::Item { content } => {
                if let Some(WirePersonItem::User { user_results }) = content.0 {
                    people
                        .people
                        .extend(user_results.result.as_ref().and_then(build_person));
                }
            }
            WirePersonEntryContent::Cursor { value, cursor_type } => {
                place_cursor(&mut people.top, &mut people.bottom, &value, &cursor_type);
            }
            WirePersonEntryContent::Unknown => {}
        }
    }
    Ok(people)
}

fn entries<Item: serde::de::DeserializeOwned>(body: &str) -> Result<Vec<Item>, ContractError> {
    let response: SearchResponse<Item> = serde_json::from_str(body)?;
    Ok(response
        .data
        .and_then(|data| data.search_by_raw_query)
        .and_then(|query| query.search_timeline)
        .and_then(|search| search.timeline)
        .map(|timeline| timeline.into_entries().collect())
        .unwrap_or_default())
}

fn place_cursor(
    top: &mut Option<Cursor>,
    bottom: &mut Option<Cursor>,
    value: &str,
    cursor_type: &WireCursorType,
) {
    match cursor_type {
        WireCursorType::Top => *top = Some(Cursor(value.to_string())),
        WireCursorType::Bottom => *bottom = Some(Cursor(value.to_string())),
        WireCursorType::Other => {}
    }
}
