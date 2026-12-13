use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct MutedAccount {
    pub handle: String,
    #[serde(default)]
    pub muted_at: Option<String>,
}

impl MutedAccount {
    pub fn new(handle: String, muted_at: Option<String>) -> Self {
        Self {
            handle: handle.to_lowercase(),
            muted_at,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::MutedAccount;

    #[test]
    fn a_muted_handle_is_kept_in_lower_case_so_it_matches_any_spelling() {
        let account = MutedAccount::new(String::from("GrowthHacks"), None);
        assert_eq!(account.handle, "growthhacks");
        assert_eq!(account.muted_at, None);
    }
}
