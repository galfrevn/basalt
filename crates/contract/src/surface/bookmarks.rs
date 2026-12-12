use basalt_model::{Capture, Surface};

use crate::bookmarks::read_bookmarks_page;
use crate::error::ContractError;
use crate::request::Request;

pub(crate) fn read(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    Ok(Some(Capture {
        surface: Surface::Bookmarks,
        page: read_bookmarks_page(request, body)?,
        header: None,
        trends: Vec::new(),
        profile_identifier: None,
    }))
}
