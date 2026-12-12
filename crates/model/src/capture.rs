use crate::{Page, Surface};

#[derive(Clone, Debug, PartialEq)]
pub struct Capture {
    pub surface: Surface,
    pub page: Page,
}
