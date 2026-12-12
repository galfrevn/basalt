use crate::{AuthorIdentifier, Header, Page, Surface};

#[derive(Clone, Debug, PartialEq)]
pub struct Capture {
    pub surface: Surface,
    pub page: Page,
    pub header: Option<Header>,
    pub profile_identifier: Option<AuthorIdentifier>,
}
