use basalt_model::{Capture, Header, Page, Surface};

use crate::error::ContractError;
use crate::lists::{read_list, read_list_timeline_page};
use crate::request::Request;

#[derive(Default, serde::Deserialize)]
struct ListVariables {
    #[serde(rename = "listId", default)]
    list_identifier: Option<String>,
}

pub(crate) fn header(_request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(list) = read_list(body)? else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::List {
            identifier: list.identifier.0.clone(),
        },
        page: Page::default(),
        header: Some(Header::List(list)),
        trends: Vec::new(),
        profile_identifier: None,
    }))
}

pub(crate) fn page(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(identifier) = request.variables::<ListVariables>().list_identifier else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::List { identifier },
        page: read_list_timeline_page(request, body)?,
        header: None,
        trends: Vec::new(),
        profile_identifier: None,
    }))
}
