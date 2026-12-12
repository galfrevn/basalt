use basalt_model::{Capture, Header, Surface};

use crate::error::ContractError;
use crate::lists::{read_list, read_list_timeline_page};
use crate::request::Request;

#[derive(Default, serde::Deserialize)]
struct ListVariables {
    #[serde(rename = "listId", default)]
    list_id: Option<String>,
}

pub(crate) fn header(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(list) = read_list(body)? else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::List {
            identifier: list.identifier.0.clone(),
        },
        page: read_list_timeline_page(request, body)?,
        header: Some(Header::List(list)),
    }))
}

pub(crate) fn page(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(identifier) = request.variables::<ListVariables>().list_id else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::List { identifier },
        page: read_list_timeline_page(request, body)?,
        header: read_list(body)?.map(Header::List),
    }))
}
