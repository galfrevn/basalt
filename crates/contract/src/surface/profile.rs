use basalt_model::{Capture, Entry, Header, Page, ProfileTab, Surface};

use crate::error::ContractError;
use crate::profile::{read_profile, read_user_timeline};
use crate::request::Request;

pub(crate) fn header(_: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(profile) = read_profile(body)? else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::Profile {
            handle: profile.handle.clone(),
            tab: ProfileTab::Posts,
        },
        page: Page::default(),
        header: Some(Header::Profile(profile)),
    }))
}

pub(crate) fn posts(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    read(request, body, ProfileTab::Posts)
}

pub(crate) fn replies(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    read(request, body, ProfileTab::Replies)
}

pub(crate) fn media(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    read(request, body, ProfileTab::Media)
}

fn read(request: &Request, body: &str, tab: ProfileTab) -> Result<Option<Capture>, ContractError> {
    let Some(mut timeline) = read_user_timeline(request.address(), body)? else {
        return Ok(None);
    };
    if tab == ProfileTab::Posts
        && timeline.page.requested.is_none()
        && let Some(mut pinned) = timeline.pinned.take()
    {
        if let Entry::Post(entry) = &mut pinned {
            entry.is_pinned = true;
        }
        timeline.page.entries.insert(0, pinned);
    }
    Ok(Some(Capture {
        surface: Surface::Profile {
            handle: String::new(),
            tab,
        },
        page: timeline.page,
        header: None,
    }))
}
