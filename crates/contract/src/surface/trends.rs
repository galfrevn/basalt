use basalt_model::{Capture, Page, Surface};

use crate::error::ContractError;
use crate::explore::read_trends;
use crate::request::Request;

pub(crate) fn read(_request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let trends = read_trends(body)?;
    if trends.is_empty() {
        return Ok(None);
    }
    Ok(Some(Capture {
        surface: Surface::default(),
        page: Page::default(),
        header: None,
        trends,
        profile_identifier: None,
    }))
}
