use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::Layout;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Preferences {
    pub theme: String,
    #[serde(default = "default_accent")]
    pub accent: String,
    #[serde(default)]
    pub layout: Layout,
}

impl Default for Preferences {
    fn default() -> Self {
        Self {
            theme: String::from("dark"),
            accent: default_accent(),
            layout: Layout::default(),
        }
    }
}

fn default_accent() -> String {
    String::from("blue")
}
