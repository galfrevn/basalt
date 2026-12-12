use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{Block, Figure};

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Article {
    pub address: String,
    pub title: String,
    pub byline: Option<String>,
    pub published: Option<String>,
    pub site: String,
    pub image: Option<Figure>,
    pub blocks: Vec<Block>,
    pub minutes: u32,
}
