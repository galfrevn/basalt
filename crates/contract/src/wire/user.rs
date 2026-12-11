#[derive(serde::Deserialize)]
pub(crate) struct WireUserResults {
    #[serde(default)]
    pub result: Option<WireUser>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireUser {
    #[serde(rename = "rest_id")]
    pub identifier: Option<String>,
    #[serde(default)]
    pub core: Option<WireUserCore>,
    #[serde(default)]
    pub avatar: Option<WireAvatar>,
    #[serde(default)]
    pub verification: Option<WireVerification>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireUserCore {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub screen_name: Option<String>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireAvatar {
    #[serde(default)]
    pub image_url: Option<String>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireVerification {
    #[serde(default)]
    pub is_blue_verified: bool,
}
