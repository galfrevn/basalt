use basalt_model::{Counts, Fragment, Media, Post};
use serde::Serialize;

use crate::Summary;

pub enum Response {
    Feed(Vec<Post>),
    Post(Box<Post>),
    Conversation(Vec<Post>),
    Surfaces(Vec<Summary>),
}

#[derive(Serialize)]
struct Author<'a> {
    name: &'a str,
    handle: &'a str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Record<'a> {
    identifier: &'a str,
    author: Author<'a>,
    text: String,
    created_at: &'a str,
    counts: Counts,
    media_urls: Vec<&'a str>,
    links: Vec<&'a str>,
    quoted_identifier: Option<&'a str>,
}

fn record(post: &Post) -> Record<'_> {
    Record {
        identifier: &post.identifier.0,
        author: Author {
            name: &post.author.name,
            handle: &post.author.handle,
        },
        text: post
            .text
            .iter()
            .map(|fragment| match fragment {
                Fragment::Text { text }
                | Fragment::Code { text }
                | Fragment::CodeBlock { text, .. } => text.clone(),
                Fragment::Link { label, .. } => label.clone(),
                Fragment::Mention { handle, .. } => format!("@{}", handle.trim_start_matches('@')),
                Fragment::Tag { label, .. } => format!("#{}", label.trim_start_matches('#')),
            })
            .collect(),
        created_at: &post.created_at,
        counts: post.counts,
        media_urls: post
            .media
            .iter()
            .map(|media| match media {
                Media::Photo(photo) => photo.source.as_str(),
                Media::Video(video) => video.source.as_str(),
            })
            .collect(),
        links: post
            .text
            .iter()
            .filter_map(|fragment| match fragment {
                Fragment::Link { target, .. }
                | Fragment::Mention { target, .. }
                | Fragment::Tag { target, .. } => Some(target.as_str()),
                _ => None,
            })
            .collect(),
        quoted_identifier: post.quote.as_ref().map(|quote| quote.identifier.0.as_str()),
    }
}

impl Response {
    pub(crate) fn serialize(&self) -> Result<String, serde_json::Error> {
        match self {
            Self::Feed(posts) | Self::Conversation(posts) => {
                serde_json::to_string(&posts.iter().map(record).collect::<Vec<_>>())
            }
            Self::Post(post) => serde_json::to_string(&record(post)),
            Self::Surfaces(summaries) => serde_json::to_string(summaries),
        }
    }
}
