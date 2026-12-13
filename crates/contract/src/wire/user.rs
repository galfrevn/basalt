use super::entities::WireEntitySet;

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
    #[serde(default)]
    pub created_at: Option<String>,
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

#[derive(serde::Deserialize)]
pub(crate) struct WireBio {
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub entities: Option<WireBioEntities>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBioEntities {
    #[serde(default)]
    pub description: Option<WireEntitySet>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WirePerspectives {
    #[serde(default)]
    pub following: bool,
    #[serde(default)]
    pub followed_by: Option<bool>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireRelationshipCounts {
    #[serde(default)]
    pub followers: Option<u32>,
    #[serde(default)]
    pub following: Option<u32>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireLocation {
    #[serde(default)]
    pub location: String,
}
