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
        line: (post.identifier.0 == identifier).then(focal_line),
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
    let focal_position = chain.iter().position(
        |entry| matches!(entry, Entry::Post(post) if post.post.identifier.0 == identifier),
    );
    if focal_position.is_none() && page.requested.is_none() {
        page.focal_position = Some(chain.len());
    }
    place_chain(&mut page, chain, focal_position);
    for thread in threads {
        if page.bottom.is_none() {
            page.bottom = thread.more;
        }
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
