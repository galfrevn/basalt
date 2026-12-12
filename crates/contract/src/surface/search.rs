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
    fn tab(&self) -> SearchTab {
        match self.product.as_deref() {
            Some("Latest") => SearchTab::Latest,
            Some("People") => SearchTab::People,
            Some("Media") => SearchTab::Media,
            _ => SearchTab::Top,
        }
    }
}

pub(crate) fn read(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let variables: SearchVariables = request.variables();
    let tab = variables.tab();
    let page = match tab {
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
    }))
}

fn people(request: &Request, body: &str) -> Result<Page, ContractError> {
    let people = read_search_people(body)?;
    Ok(Page {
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
    })
}
