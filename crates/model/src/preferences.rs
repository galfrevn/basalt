use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{
    AssistantSettings, DigestRules, FilterSettings, HomeTab, Layout, MutedAccount, Reading,
};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Preferences {
    pub theme: String,
    #[serde(default = "default_accent")]
    pub accent: String,
    #[serde(default = "default_font")]
    pub font: String,
    #[serde(default = "default_code_font")]
    pub code_font: String,
    #[serde(default = "default_text_size")]
    pub text_size: String,
    #[serde(default = "default_disabled_plugins")]
    pub disabled_plugins: Vec<String>,
    #[serde(default)]
    pub hidden_posts: Vec<String>,
    #[serde(default)]
    pub muted: Vec<MutedAccount>,
    #[serde(default)]
    pub filters: FilterSettings,
    #[serde(default = "default_is_onboarded")]
    pub is_onboarded: bool,
    #[serde(default)]
    pub is_history_paused: bool,
    #[serde(default)]
    pub layout: Layout,
    #[serde(default)]
    pub for_you_reading: Reading,
    #[serde(default)]
    pub following_reading: Reading,
    #[serde(default)]
    pub digest: DigestRules,
    #[serde(default)]
    pub caught_up_at: Option<String>,
    #[serde(default)]
    pub assistant: AssistantSettings,
    #[serde(default)]
    pub assistant_consent: Option<String>,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            theme: String::from("dark"),
            accent: default_accent(),
            font: default_font(),
            code_font: default_code_font(),
            text_size: default_text_size(),
            disabled_plugins: default_disabled_plugins(),
            hidden_posts: Vec::new(),
            muted: Vec::new(),
            filters: FilterSettings::default(),
            is_onboarded: false,
            is_history_paused: false,
            layout: Layout::default(),
            for_you_reading: Reading::default(),
            following_reading: Reading::default(),
            digest: DigestRules::default(),
            caught_up_at: None,
            assistant: AssistantSettings::default(),
            assistant_consent: None,
        }
    }
}

impl Preferences {
    pub fn reading(&self, tab: HomeTab) -> &Reading {
        match tab {
            HomeTab::ForYou => &self.for_you_reading,
            HomeTab::Following => &self.following_reading,
        }
    }

    pub fn reading_mut(&mut self, tab: HomeTab) -> &mut Reading {
        match tab {
            HomeTab::ForYou => &mut self.for_you_reading,
            HomeTab::Following => &mut self.following_reading,
        }
    }
}

fn default_disabled_plugins() -> Vec<String> {
    vec![
        String::from("bridge"),
        String::from("inspector"),
        String::from("assistant"),
    ]
}

fn default_accent() -> String {
    String::from("blue")
}

fn default_font() -> String {
    String::from("jakarta")
}

fn default_code_font() -> String {
    String::from("jetbrains")
}

fn default_text_size() -> String {
    String::from("medium")
}

fn default_is_onboarded() -> bool {
    true
}

#[cfg(test)]
mod tests {
    use super::Preferences;

    #[test]
    fn a_fresh_install_has_not_been_onboarded_yet() {
        assert!(!Preferences::default().is_onboarded);
    }

    #[test]
    fn new_preferences_use_the_standard_appearance_and_disable_optional_plugins() {
        let preferences = Preferences::default();
        assert_eq!(preferences.accent, "blue");
        assert_eq!(preferences.font, "jakarta");
        assert_eq!(preferences.code_font, "jetbrains");
        assert_eq!(preferences.text_size, "medium");
        assert_eq!(
            preferences.disabled_plugins,
            ["bridge", "inspector", "assistant"]
        );
    }
}
