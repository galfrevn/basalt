use crate::{Cursor, Entry};

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct ThreadIdentifier(pub String);

#[derive(Clone, Debug, PartialEq)]
pub struct Thread {
    pub identifier: ThreadIdentifier,
    pub entries: Vec<Entry>,
    pub more: Option<Cursor>,
    pub is_lower_quality: bool,
}
