use crate::{Header, Page, Surface, Trend};

#[derive(Clone, Debug, PartialEq)]
pub struct Capture {
    pub surface: Surface,
    pub page: Page,
    pub header: Option<Header>,
    pub trends: Vec<Trend>,
}
