use basalt_model::{AuthorIdentifier, Capture, Entry, Header, Page, ProfileTab, Surface};

use crate::error::ContractError;
use crate::profile::{read_profile, read_timeline};
use crate::request::Request;

pub(crate) fn header(_: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(profile) = read_profile(body)? else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::Profile {
            handle: profile.handle.to_lowercase(),
            tab: ProfileTab::Posts,
        },
        page: Page::default(),
        header: Some(Header::Profile(profile)),
        profile_identifier: None,
        trends: Vec::new(),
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
    #[derive(Default, serde::Deserialize)]
    struct Variables {
        #[serde(rename = "userId")]
        user_identifier: Option<String>,
        #[serde(rename = "screenName")]
        handle: Option<String>,
    }
    let variables = request.variables::<Variables>();
    let handle = variables
        .handle
        .filter(|value| !value.is_empty())
        .map(|value| value.to_lowercase());
    let identifier = variables
        .user_identifier
        .filter(|value| !value.is_empty())
        .map(AuthorIdentifier);
    if handle.is_none() && identifier.is_none() {
        return Ok(None);
    }
    let Some(mut timeline) = read_timeline(request.cursor(), body)? else {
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
            handle: handle.clone().unwrap_or_default(),
            tab,
        },
        page: timeline.page,
        header: None,
        profile_identifier: if handle.is_some() { None } else { identifier },
        trends: Vec::new(),
    }))
}
