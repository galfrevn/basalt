mod rules;
mod section;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub use rules::DigestRules;
pub use section::{DigestSection, DigestSectionKind};

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Digest {
    pub missed: u32,
    pub sections: Vec<DigestSection>,
}
