use basalt_model::{Entry, Page};

use crate::error::ContractError;
use crate::instructions::build_page;
use crate::request::Request;
use crate::wire::bookmarks::BookmarksResponse;

pub fn read_bookmarks(body: &str) -> Result<Page, ContractError> {
    read_bookmarks_page(&Request::new(None), body)
}

pub(crate) fn read_bookmarks_page(request: &Request, body: &str) -> Result<Page, ContractError> {
    let response: BookmarksResponse = serde_json::from_str(body)?;
    let mut page = response
        .data
        .and_then(|data| data.bookmark_timeline_v2)
        .and_then(|bookmarks| bookmarks.timeline)
        .map(|timeline| build_page(request, timeline))
        .unwrap_or_default();
    for entry in &mut page.entries {
        if let Entry::Post(entry) = entry {
            entry.post.is_bookmarked = true;
        }
    }
    Ok(page)
}
