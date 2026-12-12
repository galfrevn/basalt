use crate::Entry;

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct Cursor(pub String);

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Page {
    pub entries: Vec<Entry>,
    pub focal_position: Option<usize>,
    pub is_placeholder: bool,
    pub requested: Option<Cursor>,
    pub top: Option<Cursor>,
    pub bottom: Option<Cursor>,
}
