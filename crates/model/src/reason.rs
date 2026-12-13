use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::FilterRule;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Reason {
    Hidden,
    Muted,
    Promoted,
    Bait { phrase: String },
    Word { word: String, source: String },
    EmojiReply,
    YoungAccount,
    RepeatedPost,
}

impl Reason {
    pub fn rule(&self) -> Option<FilterRule> {
        match self {
            Self::Hidden | Self::Muted => None,
            Self::Promoted => Some(FilterRule::Ads),
            Self::Bait { .. } => Some(FilterRule::Bait),
            Self::Word { .. } => Some(FilterRule::Words),
            Self::EmojiReply => Some(FilterRule::EmojiReply),
            Self::YoungAccount => Some(FilterRule::YoungAccount),
            Self::RepeatedPost => Some(FilterRule::RepeatedPost),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_reason_the_reader_chose_belongs_to_no_rule() {
        assert_eq!(Reason::Hidden.rule(), None);
        assert_eq!(Reason::Muted.rule(), None);
    }

    #[test]
    fn every_rule_has_a_reason_that_reports_it() {
        for rule in FilterRule::EVERY {
            let reason = match rule {
                FilterRule::Ads => Reason::Promoted,
                FilterRule::Bait => Reason::Bait {
                    phrase: String::new(),
                },
                FilterRule::Words => Reason::Word {
                    word: String::new(),
                    source: String::new(),
                },
                FilterRule::EmojiReply => Reason::EmojiReply,
                FilterRule::YoungAccount => Reason::YoungAccount,
                FilterRule::RepeatedPost => Reason::RepeatedPost,
            };
            assert_eq!(reason.rule(), Some(rule));
        }
    }
}
