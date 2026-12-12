use basalt_model::{Capture, Location, Navigation, Site, Surface};

use crate::address::{is_viewer, locate, operation};
use crate::error::ContractError;
use crate::operation::{find, names};

const HOOK: &str = include_str!("hook.js");
const NAVIGATOR: &str = include_str!("navigate.js");

fn expression(source: &str) -> &str {
    source.trim_end().trim_end_matches(';')
}

pub struct Contract;

impl Site for Contract {
    type Error = ContractError;

    fn timeline(&self) -> &str {
        "https://x.com/home"
    }

    fn sign_in(&self) -> &str {
        "https://x.com/i/flow/login"
    }

    fn hook(&self) -> Result<String, Self::Error> {
        Ok(format!(
            "({})({});",
            expression(HOOK),
            serde_json::to_string(&names())?
        ))
    }

    fn navigator(&self) -> &str {
        expression(NAVIGATOR)
    }

    fn locate(&self, address: &str) -> Location {
        locate(address).unwrap_or(Location::Elsewhere)
    }

    fn navigation(&self, surface: &Surface) -> Result<Navigation, Self::Error> {
        crate::navigation::navigation(surface)
    }

    fn viewer(&self, address: &str, body: &str) -> Option<String> {
        if !is_viewer(address) {
            return None;
        }
        crate::navigation::valid_handle(body.trim())
            .ok()
            .map(String::from)
    }

    fn read(&self, address: &str, body: &str) -> Result<Option<Capture>, Self::Error> {
        let Some((name, request)) = operation(address) else {
            return Ok(None);
        };
        match find(&name) {
            Some(found) => (found.read)(&request, body),
            None => Ok(None),
        }
    }
}
