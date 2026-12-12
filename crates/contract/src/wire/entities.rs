#[derive(serde::Deserialize)]
pub(crate) struct WireEntitySet {
    #[serde(default)]
    pub urls: Vec<WireUrl>,
    #[serde(default)]
    pub user_mentions: Vec<WireMention>,
    #[serde(default)]
    pub hashtags: Vec<WireHashtag>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireUrl {
    #[serde(default)]
    pub url: Option<String>,
    pub expanded_url: String,
    pub display_url: String,
    pub indices: [u32; 2],
}

#[derive(serde::Deserialize)]
pub(crate) struct WireMention {
    pub screen_name: String,
    pub indices: [u32; 2],
}

#[derive(serde::Deserialize)]
pub(crate) struct WireHashtag {
    pub text: String,
    pub indices: [u32; 2],
}
