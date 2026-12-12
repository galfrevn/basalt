use basalt_model::{Capture, Entry, EntryIdentifier, ListEntry, ListSection, Page, Surface};

use crate::error::ContractError;
use crate::lists::read_lists_with_cursors;
use crate::request::Request;

pub(crate) fn read(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let (overview, top, bottom) = read_lists_with_cursors(body)?;
    let entries = overview.sections.into_iter().flat_map(entries_of).collect();
    Ok(Some(Capture {
        surface: Surface::Lists,
        page: Page {
            focal_position: None,
            entries,
            is_placeholder: false,
            requested: request.cursor(),
            top,
            bottom,
        },
        header: None,
        trends: Vec::new(),
        profile_identifier: None,
    }))
}

fn entries_of(section: ListSection) -> Vec<Entry> {
    let title = section.title;
    section
        .lists
        .into_iter()
        .map(|list| {
            Entry::List(ListEntry {
                identifier: EntryIdentifier(format!("list-{}", list.identifier.0)),
                list,
                section: title.clone(),
            })
        })
        .collect()
}
