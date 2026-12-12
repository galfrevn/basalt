use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Density, Width};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct Layout {
    pub is_sidebar_collapsed: bool,
    pub width: Width,
    pub density: Density,
    pub is_context_open: bool,
    pub is_focus_mode: bool,
    pub is_reading_position_remembered: bool,
}

impl Default for Layout {
    fn default() -> Self {
        Self {
            is_sidebar_collapsed: false,
            width: Width::default(),
            density: Density::default(),
            is_context_open: false,
            is_focus_mode: false,
            is_reading_position_remembered: true,
        }
    }
}
