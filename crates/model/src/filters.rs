use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum FilterRule {
    Ads,
    Bait,
    Words,
    EmojiReply,
    YoungAccount,
    RepeatedPost,
}

impl FilterRule {
    pub const EVERY: [Self; 6] = [
        Self::Ads,
        Self::Bait,
        Self::Words,
        Self::EmojiReply,
        Self::YoungAccount,
        Self::RepeatedPost,
    ];

    pub fn is_proposal(self) -> bool {
        matches!(
            self,
            Self::EmojiReply | Self::YoungAccount | Self::RepeatedPost
        )
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FilterSettings {
    #[serde(default = "default_enabled")]
    pub enabled: Vec<FilterRule>,
    #[serde(default = "default_words")]
    pub words: Vec<String>,
    #[serde(default)]
    pub is_shown_inline: bool,
}

impl Default for FilterSettings {
    fn default() -> Self {
        Self {
            enabled: default_enabled(),
            words: default_words(),
            is_shown_inline: false,
        }
    }
}

impl FilterSettings {
    pub fn is_enabled(&self, rule: FilterRule) -> bool {
        self.enabled.contains(&rule)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FilterCount {
    pub rule: FilterRule,
    pub count: u32,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FilterTally {
    pub total: u32,
    pub counts: Vec<FilterCount>,
}

impl FilterTally {
    pub fn count(&self, rule: FilterRule) -> u32 {
        self.counts
            .iter()
            .find(|count| count.rule == rule)
            .map_or(0, |count| count.count)
    }
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FilterPreview {
    pub examined: u32,
    pub total: u32,
    pub counts: Vec<FilterCount>,
}

fn default_enabled() -> Vec<FilterRule> {
    vec![FilterRule::Ads, FilterRule::Bait, FilterRule::Words]
}

fn default_words() -> Vec<String> {
    ["giveaway", "airdrop", "presale", "link in bio", "dm me"]
        .into_iter()
        .map(String::from)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_fixed_rules_start_on_and_the_proposals_start_off() {
        let settings = FilterSettings::default();
        for rule in [FilterRule::Ads, FilterRule::Bait, FilterRule::Words] {
            assert!(settings.is_enabled(rule));
            assert!(!rule.is_proposal());
        }
        for rule in [
            FilterRule::EmojiReply,
            FilterRule::YoungAccount,
            FilterRule::RepeatedPost,
        ] {
            assert!(!settings.is_enabled(rule));
            assert!(rule.is_proposal());
        }
    }

    #[test]
    fn a_hidden_post_is_drawn_nowhere_until_the_reader_asks_for_it() {
        assert!(!FilterSettings::default().is_shown_inline);
    }

    #[test]
    fn a_new_word_list_starts_from_the_words_the_reader_can_remove() {
        assert!(FilterSettings::default().words.contains(&"giveaway".into()));
    }

    #[test]
    fn a_tally_reports_zero_for_a_rule_that_hid_nothing() {
        let tally = FilterTally {
            total: 3,
            counts: vec![FilterCount {
                rule: FilterRule::Ads,
                count: 3,
            }],
        };
        assert_eq!(tally.count(FilterRule::Ads), 3);
        assert_eq!(tally.count(FilterRule::Bait), 0);
    }
}
