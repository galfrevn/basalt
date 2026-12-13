use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::{
    AccountSummary, CaughtUp, Connection, Digest, EntryIdentifier, Feed, FilterTally, Header,
    KeptFeed, Notice, Outgoing, Position, Post, PostIdentifier, Preferences, Session, Surface,
    Translation, Tray, Trend,
};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Snapshot {
    pub session: Session,
    #[serde(default)]
    pub connection: Connection,
    pub surface: Surface,
    pub header: Option<Header>,
    pub viewer: Option<String>,
    pub feed: Feed,
    pub thread: Option<Vec<Post>>,
    pub preferences: Preferences,
    pub trends: Vec<Trend>,
    #[serde(default)]
    #[ts(type = "number | null")]
    pub trends_updated_at: Option<u64>,
    pub pending: Vec<PostIdentifier>,
    pub notice: Option<Notice>,
    #[serde(default)]
    pub outgoing: Vec<Outgoing>,
    #[serde(default)]
    pub restore_position: Option<Position>,
    #[serde(default)]
    pub left_off: Option<EntryIdentifier>,
    #[serde(default)]
    pub caught_up: Option<CaughtUp>,
    #[serde(default)]
    pub kept: Vec<KeptFeed>,
    #[serde(default)]
    pub missed: Option<u32>,
    #[serde(default)]
    pub digest: Option<Digest>,
    #[serde(default)]
    #[ts(type = "number | null")]
    pub saved_at: Option<u64>,
    #[serde(default)]
    pub saved_posts: Option<u32>,
    #[serde(default)]
    pub unread_notifications: u32,
    #[serde(default)]
    pub filtered_this_week: FilterTally,
    #[serde(default)]
    pub translations: Vec<Translation>,
    #[serde(default)]
    pub accounts: Vec<AccountSummary>,
    pub tray: Tray,
}
