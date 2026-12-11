use basalt_model::Location;
use url::Url;

const HOSTS: [&str; 2] = ["x.com", "twitter.com"];

const SIGN_IN_PATHS: &[&str] = &[
    "/",
    "/login",
    "/logout",
    "/i/flow/login",
    "/i/flow/signup",
    "/i/flow/single_sign_on",
];

const TIMELINE_PATHS: &[&str] = &["/i/api/graphql/"];

const HOME_TIMELINE_ENDPOINTS: [&str; 2] = ["HomeTimeline", "HomeLatestTimeline"];

pub(super) fn locate(address: &str) -> Result<Location, url::ParseError> {
    let url = Url::parse(address)?;
    let host = url.host_str().unwrap_or("");

    if !HOSTS.contains(&host) {
        return Ok(Location::Elsewhere);
    }

    if url.path() == "/home" {
        return Ok(Location::Timeline);
    }

    if SIGN_IN_PATHS.iter().any(|p| *p == url.path()) || url.path().starts_with("/i/flow/") {
        return Ok(Location::SignIn);
    }

    if TIMELINE_PATHS.iter().any(|p| url.path().starts_with(p)) {
        return Ok(Location::Elsewhere);
    }

    Ok(Location::Elsewhere)
}

pub(super) fn is_timeline_operation(address: &str) -> bool {
    let Ok(url) = Url::parse(address) else {
        return false;
    };
    let Some(host) = url.host_str() else {
        return false;
    };
    if !HOSTS.contains(&host) {
        return false;
    }
    HOME_TIMELINE_ENDPOINTS
        .iter()
        .any(|endpoint| url.path().contains(endpoint))
}

pub(super) fn requested_cursor(address: &str) -> Option<String> {
    let url = Url::parse(address).ok()?;
    url.query_pairs()
        .find(|(key, _)| key == "variables")
        .and_then(|(_, value)| {
            let parsed: serde_json::Value = serde_json::from_str(&value).ok()?;
            parsed.get("cursor")?.as_str().map(String::from)
        })
}
