use crate::{Capture, Confirmation, Location, Navigation, Portrait, Signal, Surface};

pub trait Site: Send + Sync + 'static {
    type Error: std::error::Error + Send + Sync + 'static;

    fn timeline(&self) -> &str;

    fn sign_in(&self) -> &str;

    fn person(&self, handle: &str) -> String;

    fn hook(&self) -> Result<String, Self::Error>;

    fn navigator(&self) -> &str;

    fn actor(&self) -> &str;

    fn locate(&self, address: &str) -> Location;

    fn navigation(&self, surface: &Surface) -> Result<Navigation, Self::Error>;

    fn signal(&self, address: &str, body: &str) -> Option<Signal>;

    fn read(&self, address: &str, body: &str) -> Result<Option<Capture>, Self::Error>;

    fn portraits(&self, body: &str) -> Vec<Portrait>;

    fn confirm(&self, address: &str, body: &str) -> Option<Confirmation>;

    fn operation(&self, address: &str) -> Option<String>;

    fn diagnosis(&self, address: &str) -> Option<String>;

    fn shape(&self, address: &str, body: &str) -> String;

    fn image(&self, address: &str, pixels: u32) -> Option<String>;

    fn video(&self, variants: &[String], pixels: u32) -> Option<String>;

    fn referrer(&self) -> &str;
}
