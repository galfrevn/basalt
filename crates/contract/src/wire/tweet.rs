use super::card::WireCard;
use super::entities::{WireEntitySet, WireHashtag, WireMention, WireUrl};
use super::lenient::Lenient;
use super::media::WireMedia;
use super::user::WireUserResults;

#[derive(serde::Deserialize)]
pub(crate) struct TweetResults {
    #[serde(default)]
    pub result: Option<TweetResult>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum TweetResult {
    Tweet(Box<WireTweet>),
    #[serde(rename = "TweetWithVisibilityResults")]
    Limited {
        tweet: Box<WireTweet>,
    },
    #[serde(other)]
    Unknown,
}

impl TweetResult {
    pub(crate) fn tweet(&self) -> Option<&WireTweet> {
        match self {
            Self::Tweet(tweet) | Self::Limited { tweet } => Some(tweet),
            Self::Unknown => None,
        }
    }
}

impl TweetResults {
    pub(crate) fn tweet(&self) -> Option<&WireTweet> {
        self.result.as_ref()?.tweet()
    }
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTweet {
    #[serde(rename = "rest_id")]
    pub identifier: Option<String>,
    #[serde(default)]
    pub core: Option<WireTweetCore>,
    #[serde(default)]
    pub details: Option<WireDetails>,
    #[serde(default)]
    pub counts: Option<WireCounts>,
    #[serde(default)]
    pub views: Option<WireViews>,
    #[serde(default)]
    pub url_entities: Vec<WireUrl>,
    #[serde(default)]
    pub mention_entities: Vec<WireMention>,
    #[serde(rename = "media_entities2", default)]
    pub media_entities: Vec<WireMedia>,
    #[serde(default)]
    pub card: Option<Lenient<WireCard>>,
    #[serde(default)]
    pub legacy: Option<WireLegacy>,
    #[serde(default)]
    pub perspective: Option<WirePerspective>,
    #[serde(default)]
    pub quoted_tweet_results: Option<TweetResults>,
    #[serde(default)]
    pub note_tweet: Option<WireNoteTweet>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTweetCore {
    #[serde(default)]
    pub user_results: Option<WireUserResults>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireDetails {
    #[serde(default)]
    pub full_text: String,
    #[serde(default)]
    pub created_at_ms: Option<i64>,
    #[serde(default)]
    pub display_text_range: Option<[u32; 2]>,
    #[serde(default)]
    pub hashtag_entities: Vec<WireHashtag>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireCounts {
    #[serde(default)]
    pub reply_count: Option<u32>,
    #[serde(default)]
    pub retweet_count: Option<u32>,
    #[serde(default)]
    pub quote_count: Option<u32>,
    #[serde(default)]
    pub favorite_count: Option<u32>,
    #[serde(default)]
    pub bookmark_count: Option<u32>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireViews {
    #[serde(default)]
    pub count: Option<String>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireLegacy {
    #[serde(default)]
    pub retweeted_status_results: Option<TweetResults>,
    #[serde(rename = "in_reply_to_status_id_str", default)]
    pub reply_to: Option<String>,
    #[serde(rename = "lang", default)]
    pub language: Option<String>,
    #[serde(rename = "possibly_sensitive", default)]
    pub is_sensitive: bool,
    #[serde(flatten)]
    pub perspective: WirePerspective,
}

#[derive(Default, serde::Deserialize)]
pub(crate) struct WirePerspective {
    #[serde(rename = "favorited", default)]
    pub is_liked: bool,
    #[serde(rename = "retweeted", default)]
    pub is_reposted: bool,
    #[serde(rename = "bookmarked", default)]
    pub is_bookmarked: bool,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNoteTweet {
    #[serde(default)]
    pub note_tweet_results: Option<WireNoteTweetResults>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNoteTweetResults {
    #[serde(default)]
    pub result: Option<WireNote>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNote {
    pub text: String,
    #[serde(default)]
    pub entity_set: Option<WireEntitySet>,
}

#[cfg(test)]
mod tests {
    use super::WireLegacy;

    #[test]
    fn a_reply_preserves_the_identifier_of_its_parent() {
        let legacy: WireLegacy =
            serde_json::from_str(r#"{"in_reply_to_status_id_str":"123"}"#).expect("reply data");
        assert_eq!(legacy.reply_to.as_deref(), Some("123"));
    }
}
