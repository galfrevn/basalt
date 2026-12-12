use serde::{Deserialize, Serialize};
use ts_rs::TS;

mod list;
mod notification;
mod person;
mod post;
mod visit;

pub use list::ListEntry;
pub use notification::NotificationEntry;
pub use person::PersonEntry;
pub use post::PostEntry;
pub use visit::VisitEntry;

#[derive(Clone, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct EntryIdentifier(pub String);

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "camelCase")]
#[ts(export)]
pub enum Entry {
    Post(PostEntry),
    Person(PersonEntry),
    Notification(NotificationEntry),
    List(ListEntry),
    Visit(VisitEntry),
}

impl Entry {
    pub fn identifier(&self) -> &EntryIdentifier {
        match self {
            Self::Post(entry) => &entry.identifier,
            Self::Person(entry) => &entry.identifier,
            Self::Notification(entry) => &entry.identifier,
            Self::List(entry) => &entry.identifier,
            Self::Visit(entry) => &entry.identifier,
        }
    }
}
