use basalt_model::Location;
use url::Url;

const HOSTS: [&str; 2] = ["x.com", "twitter.com"];

const OPERATION_HOSTS: [&str; 3] = ["x.com", "api.x.com", "twitter.com"];

const SIGN_IN_PATHS: &[&str] = &[
    "/",
    "/login",
    "/logout",
    "/i/flow/login",
    "/i/flow/signup",
    "/i/flow/single_sign_on",
];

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

    if SIGN_IN_PATHS
        .iter()
        .any(|path_entry| *path_entry == url.path())
        || url.path().starts_with("/i/flow/")
    {
        return Ok(Location::SignIn);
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
    if !OPERATION_HOSTS.contains(&host) {
        return false;
    }
    let Some(last_segment) = url
        .path_segments()
        .and_then(|mut segments| segments.next_back())
    else {
        return false;
    };
    HOME_TIMELINE_ENDPOINTS.contains(&last_segment)
}

pub(super) fn requested_cursor(address: &str) -> Option<String> {
    let url = Url::parse(address).ok()?;
    url.query_pairs()
        .find(|(parameter_key, _)| parameter_key == "variables")
        .and_then(|(_, value)| {
            let parsed: serde_json::Value = serde_json::from_str(&value).ok()?;
            parsed.get("cursor")?.as_str().map(String::from)
        })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn timeline_endpoints_on_the_api_host_match() {
        assert!(is_timeline_operation(
            "https://api.x.com/graphql/abc/HomeTimeline?variables=%7B%7D"
        ));
        assert!(is_timeline_operation(
            "https://api.x.com/graphql/abc/HomeLatestTimeline"
        ));
        assert!(!is_timeline_operation(
            "https://api.x.com/graphql/abc/HomeTimelineSettings"
        ));
    }

    #[test]
    fn exact_timeline_endpoints_match() {
        assert!(is_timeline_operation(
            "https://x.com/i/api/graphql/abc/HomeTimeline"
        ));
        assert!(is_timeline_operation(
            "https://x.com/i/api/graphql/abc/HomeLatestTimeline"
        ));
    }

    #[test]
    fn home_timeline_something_is_rejected() {
        assert!(!is_timeline_operation(
            "https://x.com/i/api/graphql/abc/HomeTimelineSomething"
        ));
    }

    #[test]
    fn unrelated_paths_are_rejected() {
        assert!(!is_timeline_operation(
            "https://x.com/i/api/graphql/abc/SomeOtherOperation"
        ));
        assert!(!is_timeline_operation("https://x.com/home"));
        assert!(!is_timeline_operation(
            "https://other.com/i/api/graphql/abc/HomeTimeline"
        ));
    }

    #[test]
    fn the_cursor_in_the_variables_parameter_is_the_requested_cursor() {
        assert_eq!(
            requested_cursor(
                "https://api.x.com/graphql/abc/HomeTimeline?variables=%7B%22count%22%3A20%2C%22cursor%22%3A%22DAABCgAB%2B%2F%3D%3D%22%7D"
            )
            .as_deref(),
            Some("DAABCgAB+/==")
        );
    }

    #[test]
    fn an_address_without_variables_requests_no_cursor() {
        assert_eq!(
            requested_cursor("https://api.x.com/graphql/abc/HomeTimeline"),
            None
        );
    }

    #[test]
    fn variables_without_a_cursor_request_no_cursor() {
        assert_eq!(
            requested_cursor(
                "https://api.x.com/graphql/abc/HomeTimeline?variables=%7B%22count%22%3A20%2C%22seenTweetIds%22%3A%5B%5D%7D"
            ),
            None
        );
    }

    #[test]
    fn sign_in_paths_are_located() {
        assert_eq!(
            locate("https://x.com/i/flow/login").unwrap(),
            Location::SignIn
        );
        assert_eq!(
            locate("https://x.com/i/flow/signup").unwrap(),
            Location::SignIn
        );
        assert_eq!(
            locate("https://x.com/i/flow/single_sign_on").unwrap(),
            Location::SignIn
        );
        assert_eq!(locate("https://x.com/login").unwrap(), Location::SignIn);
    }
}
