use serde::de::IgnoredAny;

use super::tweet::TweetResults;

#[derive(Default, serde::Deserialize)]
pub(crate) struct MutationVariables {
    #[serde(rename = "tweet_id", default)]
    pub post: Option<String>,
    #[serde(rename = "source_tweet_id", default)]
    pub source: Option<String>,
    #[serde(default)]
    pub reply: Option<WireReplyTarget>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireReplyTarget {
    #[serde(rename = "in_reply_to_tweet_id", default)]
    pub parent: Option<String>,
}

#[derive(serde::Deserialize)]
pub(crate) struct MutationResponse {
    #[serde(default)]
    pub data: Option<MutationData>,
}

#[derive(Default, serde::Deserialize)]
pub(crate) struct MutationData {
    #[serde(rename = "favorite_tweet", default)]
    pub liked: Option<IgnoredAny>,
    #[serde(rename = "unfavorite_tweet", default)]
    pub unliked: Option<IgnoredAny>,
    #[serde(rename = "create_retweet", default)]
    pub reposted: Option<IgnoredAny>,
    #[serde(rename = "unretweet", default)]
    pub unreposted: Option<IgnoredAny>,
    #[serde(rename = "tweet_bookmark_put", default)]
    pub bookmarked: Option<IgnoredAny>,
    #[serde(rename = "tweet_bookmark_delete", default)]
    pub unbookmarked: Option<IgnoredAny>,
    #[serde(rename = "create_tweet", default)]
    pub created: Option<WireCreatedPost>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireCreatedPost {
    #[serde(default)]
    pub tweet_results: Option<TweetResults>,
}
