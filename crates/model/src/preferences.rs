use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Layout, Position, PostIdentifier};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Preferences {
    pub theme: String,
    #[serde(default = "default_accent")]
    pub accent: String,
    #[serde(default = "default_font")]
    pub font: String,
    #[serde(default = "default_text_size")]
    pub text_size: String,
    #[serde(default = "default_disabled_plugins")]
    pub disabled_plugins: Vec<String>,
    #[serde(default)]
    pub hidden_posts: Vec<String>,
    #[serde(default)]
    pub muted_handles: Vec<String>,
    #[serde(default)]
    pub layout: Layout,
    #[serde(default)]
    pub for_you_position: Option<Position>,
    #[serde(default)]
    pub following_position: Option<Position>,
    #[serde(default)]
    pub for_you_seen: Option<PostIdentifier>,
    #[serde(default)]
    pub following_seen: Option<PostIdentifier>,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            theme: String::from("dark"),
            accent: default_accent(),
            font: default_font(),
            text_size: default_text_size(),
            disabled_plugins: default_disabled_plugins(),
            hidden_posts: Vec::new(),
            muted_handles: Vec::new(),
            layout: Layout::default(),
            for_you_position: None,
            following_position: None,
            for_you_seen: None,
            following_seen: None,
        }
    }
}

fn default_disabled_plugins() -> Vec<String> {
    vec![String::from("bridge"), String::from("inspector")]
}

fn default_accent() -> String {
    String::from("blue")
}

fn default_font() -> String {
    String::from("system")
}

fn default_text_size() -> String {
    String::from("medium")
}

#[cfg(test)]
mod tests {
    use super::Preferences;

    #[test]
    fn new_preferences_use_the_standard_appearance_and_disable_developer_plugins() {
        let preferences = Preferences::default();
        assert_eq!(preferences.accent, "blue");
        assert_eq!(preferences.font, "system");
        assert_eq!(preferences.text_size, "medium");
        assert_eq!(preferences.disabled_plugins, ["bridge", "inspector"]);
    }
}
