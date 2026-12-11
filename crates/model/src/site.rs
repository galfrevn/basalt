use crate::{Location, Page};

pub trait Site: Send + Sync + 'static {
    type Error: std::error::Error + Send + Sync + 'static;

    fn timeline(&self) -> &str;

    fn sign_in(&self) -> &str;

    fn hook(&self) -> &str;

    fn locate(&self, address: &str) -> Location;

    fn read(&self, address: &str, body: &str) -> Result<Option<Page>, Self::Error>;
}
