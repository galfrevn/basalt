use basalt_model::{Counts, PostIdentifier};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Post {
    pub identifier: PostIdentifier,
    pub author: Author,
    pub text: String,
    pub created_at: String,
    pub counts: Counts,
    pub media_urls: Vec<String>,
    pub links: Vec<String>,
    pub quoted_identifier: Option<PostIdentifier>,
}

#[derive(Clone, Debug, PartialEq, Deserialize, Serialize)]
pub struct Author {
    pub name: String,
    pub handle: String,
}

#[derive(Deserialize)]
#[serde(untagged)]
pub enum Reading {
    Single(Post),
    Conversation(Vec<Post>),
}
