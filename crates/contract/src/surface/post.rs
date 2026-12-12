use basalt_model::{
    Capture, Conversation, Entry, EntryIdentifier, Line, Page, PostEntry, PostIdentifier, Surface,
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
    #[serde(rename = "tweetId", default)]
    identifier: Option<String>,
}

pub(crate) fn detail(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(identifier) = request.variables::<DetailVariables>().focal_identifier else {
        return Ok(None);
    };
    let conversation = read_conversation(body)?;
    Ok(Some(Capture {
        surface: Surface::Post {
            identifier: PostIdentifier(identifier),
        },
        page: page(request, conversation),
        header: None,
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
        post,
        reposted_by: None,
        is_promoted: false,
        line: Some(focal_line()),
    });
    Ok(Some(Capture {
        surface: Surface::Post {
            identifier: PostIdentifier(identifier),
        },
        page: Page {
            entries: vec![entry],
            requested: request.cursor(),
            ..Page::default()
        },
        header: None,
    }))
}

fn page(request: &Request, conversation: Conversation) -> Page {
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
        ..Page::default()
    };
    let mut chain = ancestors;
    let focal_position = match focal {
        Some(entry) => {
            chain.push(entry);
            Some(chain.len() - 1)
        }
        None => None,
    };
    place_chain(&mut page, chain, focal_position);
    for thread in threads {
        place_chain(&mut page, thread.entries, None);
    }
    page
}

fn place_chain(page: &mut Page, entries: Vec<Entry>, focal_position: Option<usize>) {
    let count = entries.len();
    for (position, entry) in entries.into_iter().enumerate() {
        let line = if count < 2 && focal_position != Some(position) {
            None
        } else {
            Some(Line {
                has_line_above: position > 0,
                has_line_below: position + 1 < count,
                is_focal: focal_position == Some(position),
            })
        };
        page.entries.push(with_line(entry, line));
    }
}

fn focal_line() -> Line {
    Line {
        has_line_above: false,
        has_line_below: false,
        is_focal: true,
    }
}

fn with_line(entry: Entry, line: Option<Line>) -> Entry {
    match entry {
        Entry::Post(post) => Entry::Post(PostEntry { line, ..post }),
        other => other,
    }
}
