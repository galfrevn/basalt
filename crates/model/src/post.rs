use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, Counts, Fragment, Media, Preview};

#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct PostIdentifier(pub String);

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Post {
    pub identifier: PostIdentifier,
    pub author: Author,
    pub created_at: String,
    pub text: Vec<Fragment>,
    pub media: Vec<Media>,
    #[serde(default)]
    pub preview: Option<Preview>,
    pub counts: Counts,
    pub quote: Option<Box<Post>>,
    pub permalink: String,
    pub is_liked: bool,
    pub is_reposted: bool,
    pub is_bookmarked: bool,
}
