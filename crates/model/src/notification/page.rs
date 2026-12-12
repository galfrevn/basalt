use crate::{Cursor, Notification};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct NotificationPage {
    pub notifications: Vec<Notification>,
    pub top: Option<Cursor>,
    pub bottom: Option<Cursor>,
}
