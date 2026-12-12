use basalt_model::{
    Capture, Conversation, Entry, EntryIdentifier, Page, PostEntry, PostIdentifier, Surface,
};

use crate::conversation::{read_conversation, read_post};
use crate::error::ContractError;
use crate::request::Request;

const ENTRY_PREFIX: &str = "tweet-";

#[derive(Default, serde::Deserialize)]
struct DetailVariables {
    #[serde(rename = "focalTweetId", default)]
    focal_identifier: Option<String>,
}

#[derive(Default, serde::Deserialize)]
struct PostVariables {
    #[serde(rename = "tweetId", alias = "restId", default)]
    identifier: Option<String>,
}

pub(crate) fn detail(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(identifier) = request.variables::<DetailVariables>().focal_identifier else {
        return Ok(None);
    };
    let conversation = read_conversation(body)?;
    Ok(Some(Capture {
        surface: Surface::Post {
            identifier: PostIdentifier(identifier.clone()),
        },
        page: page(request, conversation, &identifier),
        header: None,
        profile_identifier: None,
        trends: Vec::new(),
    }))
}

pub(crate) fn single(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(identifier) = request.variables::<PostVariables>().identifier else {
        return Ok(None);
    };
    let Some(post) = read_post(body)? else {
        return Ok(None);
    };
    let entry = Entry::Post(PostEntry {
        identifier: EntryIdentifier(format!("{ENTRY_PREFIX}{}", post.identifier.0)),
        reply_to: None,
        line: None,
        post,
        reposted_by: None,
        is_promoted: false,
        is_pinned: false,
    });
    Ok(Some(Capture {
        surface: Surface::Post {
            identifier: PostIdentifier(identifier),
        },
        page: Page {
            entries: vec![entry],
            is_placeholder: true,
            requested: request.cursor(),
            ..Page::default()
        },
        header: None,
        profile_identifier: None,
        trends: Vec::new(),
    }))
}

fn page(request: &Request, conversation: Conversation, identifier: &str) -> Page {
    let Conversation {
        ancestors,
        focal,
        threads,
        bottom,
        ..
    } = conversation;
    let mut page = Page {
        requested: request.cursor(),
        bottom,
        is_placeholder: false,
        ..Page::default()
    };
    let mut chain = ancestors;
    chain.extend(focal);
    let is_focal_found = chain
        .iter()
        .any(|entry| matches!(entry, Entry::Post(post) if post.post.identifier.0 == identifier));
    if !is_focal_found && page.requested.is_none() {
        page.focal_position = Some(chain.len());
    }
    page.entries.extend(chain);
    for thread in threads {
        if page.bottom.is_none() {
            page.bottom = thread.more;
        }
        page.entries.extend(thread.entries);
    }
    page
}
