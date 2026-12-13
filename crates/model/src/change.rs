use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{
    AccountSummary, CaughtUp, Connection, Digest, Entry, EntryIdentifier, FeedStatus, FilterTally,
    Filtered, Header, Notice, Outgoing, Position, Post, PostIdentifier, Preferences, Session,
    Surface, Translation, Tray, Trend,
};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "field", content = "value", rename_all = "camelCase")]
#[ts(export)]
pub enum Change {
    Session(Session),
    Connection(Connection),
    Surface(Surface),
    Header(Option<Box<Header>>),
    Viewer(Option<String>),
    Feed(FeedChange),
    Thread(Option<Vec<Post>>),
    Preferences(Box<Preferences>),
    Trends(Vec<Trend>),
    TrendsUpdatedAt(#[ts(type = "number | null")] Option<u64>),
    Pending(Vec<PostIdentifier>),
    Notice(Option<Notice>),
    Outgoing(Vec<Outgoing>),
    RestorePosition(Option<Position>),
    LeftOff(Option<EntryIdentifier>),
    CaughtUp(Option<CaughtUp>),
    Kept(Vec<KeptChange>),
    Missed(Option<u32>),
    Digest(Option<Digest>),
    SavedAt(#[ts(type = "number | null")] Option<u64>),
    SavedPosts(Option<u32>),
    UnreadNotifications(u32),
    FilteredThisWeek(FilterTally),
    Translations(Vec<Translation>),
    Accounts(Vec<AccountSummary>),
    Tray(Tray),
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

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct KeptChange {
    pub surface: Surface,
    pub feed: FeedChange,
    pub title: Option<String>,
    #[ts(type = "number")]
    pub updated_at: u64,
}
