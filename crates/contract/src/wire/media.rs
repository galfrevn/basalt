#[derive(serde::Deserialize)]
pub(crate) struct WireMedia {
    #[serde(rename = "type")]
    pub kind: String,
    #[serde(default)]
    pub media_url_https: Option<String>,
    #[serde(default)]
    pub ext_alt_text: Option<String>,
    #[serde(default)]
    pub indices: Option<[u32; 2]>,
    #[serde(default)]
    pub original_info: Option<WireOriginalInfo>,
    #[serde(default)]
    pub video_info: Option<WireVideoInfo>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireOriginalInfo {
    pub width: u32,
    pub height: u32,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireVideoInfo {
    #[serde(default)]
    pub duration_millis: Option<u64>,
    #[serde(default)]
    pub variants: Vec<WireVariant>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireVariant {
    pub url: String,
    #[serde(default)]
    pub content_type: Option<String>,
    #[serde(default)]
    pub bitrate: Option<u64>,
}
