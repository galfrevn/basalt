use basalt_model::{Capture, Confirmation, Location, Navigation, Portrait, Site, Surface};

use crate::address::{diagnosis, is_viewer, locate, operation};
use crate::error::ContractError;
use crate::mutation;
use crate::operation::{find, names};
use crate::portrait::read_portraits;

const HOOK: &str = include_str!("hook.js");
const NAVIGATOR: &str = include_str!("navigate.js");
const ACTOR: &str = include_str!("act.js");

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
            serde_json::to_string(&watched())?
        ))
    }

    fn navigator(&self) -> &str {
        expression(NAVIGATOR)
    }

    fn actor(&self) -> &str {
        expression(ACTOR)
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

    fn portraits(&self, body: &str) -> Vec<Portrait> {
        read_portraits(body)
    }

    fn confirm(&self, address: &str, body: &str) -> Option<Confirmation> {
        mutation::confirm(address, body)
    }

    fn operation(&self, address: &str) -> Option<String> {
        operation(address).map(|(name, _)| name)
    }

    fn diagnosis(&self, address: &str) -> Option<String> {
        diagnosis(address)
    }

    fn shape(&self, address: &str, body: &str) -> String {
        let request = operation(address).map(|(_, request)| request);
        crate::shape::shape(request.as_ref().and_then(|request| request.text()), body)
    }

    fn image(&self, address: &str, pixels: u32) -> Option<String> {
        crate::image::image_variant(address, pixels)
    }

    fn video(&self, variants: &[String], pixels: u32) -> Option<String> {
        crate::video::video_variant(variants, pixels)
    }

    fn referrer(&self) -> &str {
        crate::video::REFERRER
    }
}

fn watched() -> Vec<&'static str> {
    names().into_iter().chain(mutation::names()).collect()
}
