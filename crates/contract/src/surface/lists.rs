use basalt_model::{Capture, Entry, EntryIdentifier, ListEntry, ListSection, Page, Surface};

use crate::error::ContractError;
use crate::lists::read_lists;
use crate::request::Request;

pub(crate) fn read(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let entries = read_lists(body)?
        .sections
        .into_iter()
        .flat_map(entries_of)
        .collect();
    Ok(Some(Capture {
        surface: Surface::Lists,
        page: Page {
            entries,
            requested: request.cursor(),
            ..Page::default()
        },
        header: None,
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
