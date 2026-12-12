use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct DigestRules {
    pub accounts: Vec<String>,
    pub keywords: Vec<String>,
    pub is_engagement_weighted: bool,
    pub are_reposts_demoted: bool,
    pub are_replies_demoted: bool,
    pub author_limit: u8,
}

impl Default for DigestRules {
    fn default() -> Self {
        Self {
            accounts: Vec::new(),
            keywords: Vec::new(),
            is_engagement_weighted: true,
            are_reposts_demoted: false,
            are_replies_demoted: false,
            author_limit: 3,
        }
    }
}
