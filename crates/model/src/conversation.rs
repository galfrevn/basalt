use crate::{Cursor, Entry, Thread};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Conversation {
    pub ancestors: Vec<Entry>,
    pub focal: Option<Entry>,
    pub threads: Vec<Thread>,
    pub bottom: Option<Cursor>,
    pub lower_quality_replies: Option<Cursor>,
}
