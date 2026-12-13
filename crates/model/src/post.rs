use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Author, Counts, Fragment, Language, Media, Poll, Preview};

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
    #[serde(default)]
    pub poll: Option<Poll>,
    pub counts: Counts,
    pub quote: Option<Box<Post>>,
    #[serde(default)]
    pub is_quote_unavailable: bool,
    pub permalink: String,
    #[serde(default)]
    pub language: Option<String>,
    #[serde(default)]
    pub is_sensitive: bool,
    pub is_liked: bool,
    pub is_reposted: bool,
    pub is_bookmarked: bool,
}

impl Post {
    pub fn needs_translation(&self, reading: &str) -> bool {
        self.language.as_deref().is_some_and(|code| {
            Language::is_known(code)
                && Language::name(code).is_none_or(|name| !name.eq_ignore_ascii_case(reading))
        })
    }
}

#[cfg(test)]
mod tests {
    use crate::{Author, AuthorIdentifier, Counts, Post, PostIdentifier};

    fn post(language: Option<&str>) -> Post {
        Post {
            identifier: PostIdentifier(String::from("1")),
            author: Author {
                identifier: AuthorIdentifier(String::from("1")),
                name: String::from("Reader"),
                handle: String::from("reader"),
                avatar: None,
                is_verified: false,
                joined_at: None,
            },
            created_at: String::new(),
            text: Vec::new(),
            media: Vec::new(),
            preview: None,
            poll: None,
            counts: Counts::default(),
            quote: None,
            is_quote_unavailable: false,
            permalink: String::new(),
            language: language.map(String::from),
            is_sensitive: false,
            is_liked: false,
            is_reposted: false,
            is_bookmarked: false,
        }
    }

    #[test]
    fn a_post_written_in_another_language_is_worth_translating() {
        assert!(post(Some("ja")).needs_translation("English"));
    }

    #[test]
    fn a_post_already_in_the_reading_language_is_not_translated() {
        assert!(!post(Some("en")).needs_translation("english"));
    }

    #[test]
    fn a_post_whose_language_the_site_did_not_report_is_not_translated() {
        assert!(!post(None).needs_translation("English"));
        assert!(!post(Some("und")).needs_translation("English"));
    }
}
