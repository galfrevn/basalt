use basalt_model::{
    Cursor, List, ListIdentifier, ListSection, ListSectionKind, ListsOverview, Owner, Page,
};

use crate::error::ContractError;
use crate::instructions::build_page;
use crate::request::Request;
use crate::wire::lists::{
    ListResponse, ListTimelineResponse, ListsEntry, ListsEntryContent, ListsInstruction,
    ListsItemContent, ListsResponse, WireAccess, WireBanner, WireList,
};
use crate::wire::timeline::WireCursorType;
use crate::wire::user::WireUser;

const YOURS_PREFIX: &str = "owned-subscribed-list-module";
const SUGGESTED_PREFIX: &str = "list-to-follow-module";

pub fn read_lists(body: &str) -> Result<ListsOverview, ContractError> {
    Ok(read_lists_with_cursors(body)?.0)
}

pub(crate) fn read_lists_with_cursors(
    body: &str,
) -> Result<(ListsOverview, Option<Cursor>, Option<Cursor>), ContractError> {
    let response: ListsResponse = serde_json::from_str(body)?;
    let Some(timeline) = response
        .data
        .and_then(|data| data.viewer_v2)
        .and_then(|viewer| viewer.list_management_timeline)
        .and_then(|management| management.timeline)
    else {
        return Ok((ListsOverview::default(), None, None));
    };
    let mut top = None;
    let mut bottom = None;
    let sections = timeline
        .instructions
        .into_iter()
        .filter_map(|instruction| instruction.0)
        .flat_map(|instruction| match instruction {
            ListsInstruction::AddEntries { entries } => entries,
            ListsInstruction::Unknown => Vec::new(),
        })
        .filter_map(|entry| entry.0)
        .filter_map(|entry| {
            if let ListsEntryContent::Cursor { value, cursor_type } = &entry.content {
                match cursor_type {
                    WireCursorType::Top => top = Some(Cursor(value.clone())),
                    WireCursorType::Bottom => bottom = Some(Cursor(value.clone())),
                    WireCursorType::Other => {}
                }
            }
            build_section(entry)
        })
        .collect();
    Ok((ListsOverview { sections }, top, bottom))
}

pub fn read_list(body: &str) -> Result<Option<List>, ContractError> {
    let response: ListResponse = serde_json::from_str(body)?;
    Ok(response
        .data
        .and_then(|data| data.list_by_rest_id_v2)
        .as_ref()
        .and_then(build_list))
}

pub fn read_list_timeline(body: &str) -> Result<Page, ContractError> {
    read_list_timeline_page(&Request::new(None), body)
}

pub(crate) fn read_list_timeline_page(
    request: &Request,
    body: &str,
) -> Result<Page, ContractError> {
    let response: ListTimelineResponse = serde_json::from_str(body)?;
    Ok(response
        .data
        .and_then(|data| data.list_by_rest_id_v2)
        .and_then(|list| list.tweets_timeline)
        .and_then(|posts| posts.timeline)
        .map(|timeline| build_page(request, timeline))
        .unwrap_or_default())
}

fn build_section(entry: ListsEntry) -> Option<ListSection> {
    let ListsEntryContent::Module { header, items } = entry.content else {
        return None;
    };
    let lists = items
        .iter()
        .filter_map(|item| item.0.as_ref())
        .filter_map(|item| match &item.item.content {
            ListsItemContent::List { list } => build_list(list),
            ListsItemContent::Unknown => None,
        })
        .collect();
    Some(ListSection {
        kind: section_kind(&entry.identifier),
        title: header
            .and_then(|header| header.text)
            .filter(|text| !text.is_empty()),
        lists,
    })
}

fn section_kind(identifier: &str) -> ListSectionKind {
    if identifier.starts_with(YOURS_PREFIX) {
        ListSectionKind::Yours
    } else if identifier.starts_with(SUGGESTED_PREFIX) {
        ListSectionKind::Suggested
    } else {
        ListSectionKind::Other
    }
}

fn build_list(list: &WireList) -> Option<List> {
    Some(List {
        identifier: ListIdentifier(list.identifier.clone()?),
        name: list.name.clone().filter(|name| !name.is_empty())?,
        description: list
            .description
            .clone()
            .filter(|description| !description.trim().is_empty()),
        banner: banner_address(list.custom_banner_media.as_ref())
            .or_else(|| banner_address(list.default_banner_media.as_ref())),
        members: list.member_count,
        followers: list.subscriber_count,
        member_summary: list.members_context.clone(),
        follower_summary: list.followers_context.clone(),
        member_avatars: list.facepile_urls.clone(),
        owner: list
            .owner_results
            .as_ref()
            .and_then(|results| results.result.as_ref())
            .and_then(build_owner),
        is_private: [list.mode, list.accessibility].contains(&Some(WireAccess::Private)),
    })
}

fn banner_address(banner: Option<&WireBanner>) -> Option<String> {
    banner?.media_info.as_ref()?.original_img_url.clone()
}

fn build_owner(user: &WireUser) -> Option<Owner> {
    let core = user.core.as_ref()?;
    let handle = core.screen_name.clone()?;
    Some(Owner {
        name: core.name.clone().unwrap_or_else(|| handle.clone()),
        handle,
        avatar: user
            .avatar
            .as_ref()
            .and_then(|avatar| avatar.image_url.as_deref())
            .map(|address| address.replace("_normal.", "_bigger.")),
    })
}
