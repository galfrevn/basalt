use basalt_model::Location;
use url::Url;

use crate::request::Request;

const HOSTS: [&str; 2] = ["x.com", "twitter.com"];

const OPERATION_HOSTS: [&str; 3] = ["x.com", "api.x.com", "twitter.com"];

const SIGN_IN_PATHS: &[&str] = &[
    "/",
    "/login",
    "/logout",
    "/account/access",
    "/i/flow/login",
    "/i/flow/signup",
    "/i/flow/single_sign_on",
];

const VIEWER_PATH: &str = "/i/basalt/viewer";

const CONNECTION_PATH: &str = "/i/basalt/connection";

const BADGES_PATHS: [&str; 2] = [
    "/i/api/2/badge_count/badge_count.json",
    "/2/badge_count/badge_count.json",
];

const DIAGNOSES: [(&str, &str); 2] = [
    ("/i/basalt/unread/", "unread operation"),
    ("/i/basalt/act/", "action step"),
];

const DIAGNOSIS_LIMIT: usize = 64;

pub(super) fn locate(address: &str) -> Result<Location, url::ParseError> {
    let url = Url::parse(address)?;
    let host = url.host_str().unwrap_or("");

    if !HOSTS.contains(&host) {
        return Ok(Location::Elsewhere);
    }

    if url.path() == "/home" {
        return Ok(Location::Timeline);
    }

    if SIGN_IN_PATHS
        .iter()
        .any(|path_entry| *path_entry == url.path())
        || url.path().starts_with("/i/flow/")
    {
        return Ok(Location::SignIn);
    }

    Ok(Location::Reading)
}

pub(super) fn operation(address: &str) -> Option<(String, Request)> {
    let url = Url::parse(address).ok()?;
    if !OPERATION_HOSTS.contains(&url.host_str()?) {
        return None;
    }
    let segments: Vec<&str> = url.path_segments()?.collect();
    let name = match segments.as_slice() {
        ["graphql", _, name] | ["i", "api", "graphql", _, name] => *name,
        _ => return None,
    };
    let variables = url
        .query_pairs()
        .find(|(parameter_key, _)| parameter_key == "variables")
        .map(|(_, value)| value.into_owned());
    Some((name.to_string(), Request::new(variables)))
}

pub(super) fn diagnosis(address: &str) -> Option<String> {
    let url = Url::parse(address).ok()?;
    if !HOSTS.contains(&url.host_str()?) {
        return None;
    }
    DIAGNOSES.iter().find_map(|(prefix, label)| {
        let detail = url.path().strip_prefix(prefix)?;
        let is_plain = !detail.is_empty()
            && detail.len() <= DIAGNOSIS_LIMIT
            && detail
                .chars()
                .all(|character| character.is_ascii_alphanumeric() || character == '-');
        Some(if is_plain {
            format!("{label} {detail}")
        } else {
            format!("{label} unreadable")
        })
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) enum Reported {
    Viewer,
    Connection,
    Badges,
}

pub(super) fn reported(address: &str) -> Option<Reported> {
    let url = Url::parse(address).ok()?;
    if !OPERATION_HOSTS.contains(&url.host_str()?) {
        return None;
    }
    match url.path() {
        VIEWER_PATH => Some(Reported::Viewer),
        CONNECTION_PATH => Some(Reported::Connection),
        path if BADGES_PATHS.contains(&path) => Some(Reported::Badges),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name(address: &str) -> Option<String> {
        operation(address).map(|(name, _)| name)
    }

    #[test]
    fn a_diagnosis_from_the_page_is_named_only_when_it_is_plain() {
        assert_eq!(
            diagnosis("https://x.com/i/basalt/unread/UserTweets").as_deref(),
            Some("unread operation UserTweets")
        );
        assert_eq!(
            diagnosis("https://x.com/i/basalt/act/control-missing-like").as_deref(),
            Some("action step control-missing-like")
        );
        assert_eq!(
            diagnosis("https://x.com/i/basalt/act/a%20b").as_deref(),
            Some("action step unreadable")
        );
        assert_eq!(diagnosis("https://elsewhere.test/i/basalt/act/sent"), None);
        assert_eq!(diagnosis("https://x.com/home"), None);
    }

    #[test]
    fn operations_on_the_api_host_and_the_older_path_are_named() {
        assert_eq!(
            name("https://api.x.com/graphql/abc/HomeTimeline?variables=%7B%7D").as_deref(),
            Some("HomeTimeline")
        );
        assert_eq!(
            name("https://x.com/i/api/graphql/abc/HomeLatestTimelineQuery").as_deref(),
            Some("HomeLatestTimelineQuery")
        );
    }

    #[test]
    fn pages_and_other_hosts_are_not_operations() {
        assert_eq!(name("https://x.com/home"), None);
        assert_eq!(name("https://x.com/graphql/abc"), None);
        assert_eq!(
            name("https://other.com/i/api/graphql/abc/HomeTimeline"),
            None
        );
    }

    #[test]
    fn the_cursor_in_the_variables_parameter_is_the_requested_cursor() {
        let (_, request) = operation(
            "https://api.x.com/graphql/abc/HomeTimeline?variables=%7B%22count%22%3A20%2C%22cursor%22%3A%22DAABCgAB%2B%2F%3D%3D%22%7D",
        )
        .expect("an operation");
        assert_eq!(
            request.cursor().map(|cursor| cursor.0),
            Some(String::from("DAABCgAB+/=="))
        );
    }

    #[test]
    fn an_address_without_variables_or_cursor_requests_no_cursor() {
        let (_, bare) =
            operation("https://api.x.com/graphql/abc/HomeTimeline").expect("an operation");
        assert_eq!(bare.cursor(), None);
        let (_, uncursored) = operation(
            "https://api.x.com/graphql/abc/HomeTimeline?variables=%7B%22count%22%3A20%2C%22cursor%22%3Anull%7D",
        )
        .expect("an operation");
        assert_eq!(uncursored.cursor(), None);
    }

    #[test]
    fn sign_in_paths_are_located() {
        for path in [
            "/i/flow/login",
            "/i/flow/signup",
            "/i/flow/single_sign_on",
            "/login",
            "/account/access",
        ] {
            assert_eq!(
                locate(&format!("https://x.com{path}")).unwrap(),
                Location::SignIn
            );
        }
    }

    #[test]
    fn every_other_path_on_the_site_is_reading() {
        for path in [
            "/search?q=calm",
            "/notifications",
            "/reader/status/1",
            "/i/bookmarks",
        ] {
            assert_eq!(
                locate(&format!("https://x.com{path}")).unwrap(),
                Location::Reading
            );
        }
        assert_eq!(
            locate("https://other.com/home").unwrap(),
            Location::Elsewhere
        );
    }
}
