use basalt_model::{Capture, HomeTab, Surface};

use crate::error::ContractError;
use crate::instructions::build_page;
use crate::request::Request;
use crate::wire::home::HomeResponse;

pub(crate) fn for_you(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    read(request, body, HomeTab::ForYou)
}

pub(crate) fn following(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    read(request, body, HomeTab::Following)
}

fn read(request: &Request, body: &str, tab: HomeTab) -> Result<Option<Capture>, ContractError> {
    let response: HomeResponse = serde_json::from_str(body)?;
    Ok(response
        .data
        .and_then(|data| data.home)
        .and_then(|home| home.home_timeline_urt)
        .map(|timeline| Capture {
            surface: Surface::Home { tab },
            page: build_page(request, timeline),
            header: None,
            trends: Vec::new(),
            profile_identifier: None,
        }))
}
