use super::entities::WireEntitySet;
use super::lenient::Lenient;
use super::timeline::WireEntry;
use super::user::{WireAvatar, WireVerification};

#[derive(serde::Deserialize)]
pub(crate) struct ProfileResponse {
    #[serde(default)]
    pub data: Option<ProfileData>,
}

impl ProfileResponse {
    pub(crate) fn user(self) -> Option<WireProfile> {
        match self.data?.user?.result? {
            ProfileResult::User(user) => Some(*user),
            ProfileResult::Unknown => None,
        }
    }
}

#[derive(serde::Deserialize)]
pub(crate) struct ProfileData {
    #[serde(rename = "user_result_by_screen_name", default)]
    pub user: Option<ProfileResults>,
}

#[derive(serde::Deserialize)]
pub(crate) struct ProfileResults {
    #[serde(default)]
    pub result: Option<ProfileResult>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum ProfileResult {
    User(Box<WireProfile>),
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireProfile {
    #[serde(rename = "rest_id")]
    pub identifier: Option<String>,
    #[serde(default)]
    pub core: Option<WireProfileCore>,
    #[serde(default)]
    pub avatar: Option<WireAvatar>,
    #[serde(default)]
    pub banner: Option<WireBanner>,
    #[serde(default)]
    pub profile_bio: Option<WireBio>,
    #[serde(default)]
    pub location: Option<WireLocation>,
    #[serde(default)]
    pub privacy: Option<WirePrivacy>,
    #[serde(default)]
    pub verification: Option<WireVerification>,
    #[serde(default)]
    pub relationship_counts: Option<WireRelationshipCounts>,
    #[serde(default)]
    pub tweet_counts: Option<WireTweetCounts>,
    #[serde(default)]
    pub relationship_perspectives: Option<WirePerspectives>,
    #[serde(
        rename = "profile_user_originals_timeline",
        alias = "profile_user_replies_timeline",
        alias = "profile_user_video_timeline",
        default
    )]
    pub timeline: Option<WireProfileTimeline>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireProfileCore {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub screen_name: Option<String>,
    #[serde(default)]
    pub created_at_ms: Option<i64>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireBanner {
    #[serde(default)]
    pub image_url: Option<String>,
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
    pub description: Option<Lenient<WireEntitySet>>,
    #[serde(default)]
    pub url: Option<Lenient<WireWebsiteSet>>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireWebsiteSet {
    #[serde(default)]
    pub urls: Vec<WireWebsite>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireWebsite {
    pub display_url: String,
    pub expanded_url: String,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireLocation {
    #[serde(default)]
    pub location: String,
}

#[derive(serde::Deserialize)]
pub(crate) struct WirePrivacy {
    #[serde(default)]
    pub protected: bool,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireRelationshipCounts {
    #[serde(default)]
    pub followers: u32,
    #[serde(default)]
    pub following: u32,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireTweetCounts {
    #[serde(default)]
    pub tweets: u32,
}

#[derive(serde::Deserialize)]
pub(crate) struct WirePerspectives {
    #[serde(default)]
    pub following: Option<bool>,
    #[serde(default)]
    pub followed_by: Option<bool>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireProfileTimeline {
    #[serde(default)]
    pub timeline: Option<WireProfileInstructions>,
}

#[derive(serde::Deserialize)]
pub(crate) struct WireProfileInstructions {
    #[serde(default)]
    pub instructions: Vec<Lenient<WireProfileInstruction>>,
}

#[derive(serde::Deserialize)]
#[serde(tag = "__typename")]
pub(crate) enum WireProfileInstruction {
    #[serde(rename = "TimelineAddEntries")]
    AddEntries {
        #[serde(default)]
        entries: Vec<Lenient<WireEntry>>,
    },
    #[serde(rename = "TimelinePinEntry")]
    PinEntry { entry: Lenient<WireEntry> },
    #[serde(rename = "TimelineTerminateTimeline")]
    Terminate { direction: WireDirection },
    #[serde(other)]
    Unknown,
}

#[derive(serde::Deserialize)]
pub(crate) enum WireDirection {
    Top,
    Bottom,
    #[serde(other)]
    Other,
}
