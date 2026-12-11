#[derive(serde::Deserialize, Default)]
pub(crate) struct TweetResults {
    #[serde(default)]
    pub result: Option<TweetResult>,
}

#[derive(serde::Deserialize)]
#[serde(untagged)]
pub(crate) enum TweetResult {
    Known(KnownTweetResult),
    #[allow(dead_code)]
    Unknown(serde_json::Value),
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum KnownTweetResult {
    Tweet(Box<WireTweet>),
    #[serde(rename = "TweetWithVisibilityResults")]
    TweetWithVisibilityResults {
        tweet: Box<WireTweet>,
    },
}

#[derive(serde::Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireTweet {
    #[serde(rename = "rest_id")]
    pub rest_identifier: Option<String>,
    #[serde(default)]
    pub core: Option<WireCore>,
    #[serde(default)]
    pub legacy: Option<WireLegacy>,
    #[serde(default)]
    pub views: Option<WireViews>,
    #[serde(default)]
    pub quoted_status_result: Option<WireNestedResult>,
    #[serde(default)]
    pub note_tweet: Option<WireNoteTweet>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireCore {
    #[serde(default)]
    pub user_results: Option<WireUserResults>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireUserResults {
    #[serde(default)]
    pub result: Option<WireUser>,
}

#[derive(serde::Deserialize, Default)]
pub(crate) struct WireUser {
    #[serde(rename = "rest_id")]
    pub rest_identifier: Option<String>,
    #[serde(default)]
    pub core: Option<WireUserCore>,
    #[serde(default)]
    pub avatar: Option<WireAvatar>,
    #[serde(rename = "is_blue_verified")]
    pub is_blue_verified: Option<bool>,
    #[serde(default)]
    pub legacy: Option<WireLegacyUser>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireUserCore {
    pub name: Option<String>,
    pub screen_name: Option<String>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireAvatar {
    #[serde(rename = "image_url")]
    pub image_url: Option<String>,
}

#[derive(serde::Deserialize, Default)]
pub(crate) struct WireLegacyUser {
    pub name: Option<String>,
    pub screen_name: Option<String>,
    #[serde(rename = "profile_image_url_https")]
    pub profile_image_url_https: Option<String>,
}

#[derive(serde::Deserialize, Default)]
pub(crate) struct WireLegacy {
    pub full_text: Option<String>,
    #[allow(dead_code)]
    pub display_text_range: Option<[u32; 2]>,
    pub created_at: Option<String>,
    pub reply_count: Option<u32>,
    pub retweet_count: Option<u32>,
    pub quote_count: Option<u32>,
    pub favorite_count: Option<u32>,
    pub bookmark_count: Option<u32>,
    #[serde(default)]
    pub entities: Option<WireEntities>,
    #[serde(default)]
    pub extended_entities: Option<WireExtendedEntities>,
    #[serde(rename = "retweeted_status_result")]
    pub retweeted_status_result: Option<WireNestedResult>,
}

#[derive(serde::Deserialize, Default)]
pub(crate) struct WireEntities {
    #[serde(default)]
    pub urls: Vec<WireUrl>,
    #[serde(default)]
    pub user_mentions: Vec<WireMention>,
    #[serde(default)]
    pub hashtags: Vec<WireHashtag>,
    #[serde(default)]
    pub media: Vec<WireMediaRef>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireUrl {
    #[allow(dead_code)]
    pub url: String,
    pub expanded_url: String,
    pub display_url: String,
    pub indices: [u32; 2],
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireMention {
    pub screen_name: String,
    pub indices: [u32; 2],
}

#[derive(serde::Deserialize)]
pub(crate) struct WireHashtag {
    pub text: String,
    pub indices: [u32; 2],
}

#[derive(serde::Deserialize)]
pub(crate) struct WireMediaRef {
    pub url: String,
}

#[derive(serde::Deserialize, Default)]
pub(crate) struct WireExtendedEntities {
    #[serde(default)]
    pub media: Vec<WireMediaEntity>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireMediaEntity {
    #[serde(rename = "type")]
    pub media_type: String,
    #[serde(rename = "media_url_https")]
    pub media_url_https: Option<String>,
    #[serde(default)]
    pub ext_alt_text: Option<String>,
    pub original_info: Option<WireOriginalInfo>,
    pub video_info: Option<WireVideoInfo>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireOriginalInfo {
    pub width: Option<u32>,
    pub height: Option<u32>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireVideoInfo {
    #[serde(default)]
    pub variants: Vec<WireVariant>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireVariant {
    pub url: Option<String>,
    pub content_type: Option<String>,
    pub bitrate: Option<u64>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNestedResult {
    #[serde(default)]
    pub result: Option<TweetResult>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireNoteTweet {
    pub note_tweet_results: Option<WireNoteTweetResults>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNoteTweetResults {
    #[serde(default)]
    pub result: Option<WireNoteTweetResult>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireNoteTweetResult {
    pub text: Option<String>,
    pub entity_set: Option<WireEntities>,
}

#[derive(serde::Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub(crate) struct WireViews {
    pub count: Option<String>,
}
