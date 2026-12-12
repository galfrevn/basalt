use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Density, Width};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct Layout {
    pub is_sidebar_collapsed: bool,
    pub width: Width,
    pub density: Density,
    pub is_context_open: bool,
    pub is_focus_mode: bool,
}
