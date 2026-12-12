use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{
    Digest, Entry, EntryIdentifier, FeedStatus, Filtered, Header, KeptFeed, Notice, Position, Post,
    PostIdentifier, Preferences, Session, Surface, Trend,
};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "field", content = "value", rename_all = "camelCase")]
#[ts(export)]
pub enum Change {
    Session(Session),
    Surface(Surface),
    Header(Option<Header>),
    Viewer(Option<String>),
    Feed(FeedChange),
    Thread(Option<Vec<Post>>),
    Preferences(Box<Preferences>),
    Trends(Vec<Trend>),
    Pending(Vec<PostIdentifier>),
    Notice(Option<Notice>),
    RestorePosition(Option<Position>),
    LeftOff(Option<EntryIdentifier>),
    Kept(Vec<KeptFeed>),
    Missed(Option<u32>),
    Digest(Option<Digest>),
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FeedChange {
    pub status: FeedStatus,
    pub order: Option<Vec<EntryIdentifier>>,
    pub entries: Vec<Entry>,
    pub filtered: Option<Vec<Filtered>>,
}
