use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Figure, Inline};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
#[ts(export)]
pub enum Block {
    Paragraph {
        inlines: Vec<Inline>,
    },
    Heading {
        level: u8,
        inlines: Vec<Inline>,
    },
    List {
        is_ordered: bool,
        items: Vec<Vec<Inline>>,
    },
    Quote {
        paragraphs: Vec<Vec<Inline>>,
    },
    Code {
        text: String,
    },
    Figure(Figure),
}
