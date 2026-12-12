use basalt_model::{Capture, Entry, EntryIdentifier, Page, PersonEntry, SearchTab, Surface};

use crate::error::ContractError;
use crate::request::Request;
use crate::search::{read_search_people, read_search_posts};

#[derive(Default, serde::Deserialize)]
struct SearchVariables {
    #[serde(default)]
    product: Option<String>,
    #[serde(default, rename = "rawQuery")]
    raw_query: Option<String>,
}

impl SearchVariables {
    fn tab(&self) -> Option<SearchTab> {
        match self.product.as_deref() {
            Some("Top") => Some(SearchTab::Top),
            Some("Latest") => Some(SearchTab::Latest),
            Some("People") => Some(SearchTab::People),
            Some("Media") => Some(SearchTab::Media),
            _ => None,
        }
    }
}

pub(crate) fn read(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let variables: SearchVariables = request.variables();
    let Some(tab) = variables.tab() else {
        return Ok(None);
    };
    let page = match tab {
        SearchTab::Media => {
            let mut page = read_search_posts(body)?;
            page.entries.retain(
                |entry| matches!(entry, Entry::Post(entry) if !entry.post.media.is_empty()),
            );
            page.requested = request.cursor();
            page
        }
        SearchTab::People => people(request, body)?,
        _ => {
            let mut page = read_search_posts(body)?;
            page.requested = request.cursor();
            page
        }
    };
    Ok(Some(Capture {
        surface: Surface::Search {
            query: variables.raw_query.unwrap_or_default(),
            tab,
        },
        page,
        header: None,
        trends: Vec::new(),
        profile_identifier: None,
    }))
}

fn people(request: &Request, body: &str) -> Result<Page, ContractError> {
    let people = read_search_people(body)?;
    Ok(Page {
        focal_position: None,
        entries: people
            .people
            .into_iter()
            .map(|person| {
                Entry::Person(PersonEntry {
                    identifier: EntryIdentifier(person.identifier.0.clone()),
                    person,
                })
            })
            .collect(),
        requested: request.cursor(),
        top: people.top,
        bottom: people.bottom,
        is_placeholder: false,
    })
}
