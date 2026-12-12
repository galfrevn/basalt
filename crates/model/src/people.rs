use crate::{Cursor, Person};

#[derive(Clone, Debug, Default, PartialEq)]
pub struct People {
    pub people: Vec<Person>,
    pub top: Option<Cursor>,
    pub bottom: Option<Cursor>,
}
