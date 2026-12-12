use basalt_model::Page;

use crate::error::ContractError;
use crate::instructions::build_page;
use crate::wire::bookmarks::BookmarksResponse;

pub fn read_bookmarks(body: &str) -> Result<Page, ContractError> {
    let response: BookmarksResponse = serde_json::from_str(body)?;
    Ok(response
        .data
        .and_then(|data| data.bookmark_timeline_v2)
        .and_then(|bookmarks| bookmarks.timeline)
        .map(build_page)
        .unwrap_or_default())
}
