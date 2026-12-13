use basalt_model::Signal;
use serde::Deserialize;

use crate::address::{Reported, reported};
use crate::navigation::valid_handle;

const ONLINE: &str = "online";
const OFFLINE: &str = "offline";

#[derive(Deserialize)]
struct WireBadges {
    #[serde(rename = "ntab_unread_count")]
    notifications: Option<u32>,
}

pub fn signal(address: &str, body: &str) -> Option<Signal> {
    match reported(address)? {
        Reported::Viewer => valid_handle(body.trim()).ok().map(|handle| Signal::Viewer {
            handle: String::from(handle),
        }),
        Reported::Connection => match body.trim() {
            ONLINE => Some(Signal::Connection { is_online: true }),
            OFFLINE => Some(Signal::Connection { is_online: false }),
            _ => None,
        },
        Reported::Badges => serde_json::from_str::<WireBadges>(body)
            .ok()?
            .notifications
            .map(|count| Signal::Unread { count }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_page_reports_losing_and_regaining_the_network() {
        assert_eq!(
            signal("https://x.com/i/basalt/connection", "offline"),
            Some(Signal::Connection { is_online: false })
        );
        assert_eq!(
            signal("https://x.com/i/basalt/connection", "online\n"),
            Some(Signal::Connection { is_online: true })
        );
        assert_eq!(signal("https://x.com/i/basalt/connection", "maybe"), None);
    }

    #[test]
    fn the_reader_handle_is_a_signal_only_when_it_is_a_valid_handle() {
        assert_eq!(
            signal("https://x.com/i/basalt/viewer", " reader "),
            Some(Signal::Viewer {
                handle: String::from("reader")
            })
        );
        assert_eq!(
            signal("https://x.com/i/basalt/viewer", "not a handle"),
            None
        );
    }

    #[test]
    fn the_badge_response_carries_the_unread_notification_count() {
        assert_eq!(
            signal(
                "https://x.com/i/api/2/badge_count/badge_count.json",
                r#"{"ntab_unread_count":3,"dm_unread_count":0}"#
            ),
            Some(Signal::Unread { count: 3 })
        );
        assert_eq!(
            signal(
                "https://api.x.com/2/badge_count/badge_count.json",
                r#"{"dm_unread_count":2}"#
            ),
            None
        );
        assert_eq!(
            signal("https://api.x.com/2/badge_count/badge_count.json", "<html>"),
            None
        );
    }

    #[test]
    fn a_page_response_is_not_a_signal() {
        assert_eq!(signal("https://x.com/home", "online"), None);
        assert_eq!(
            signal("https://api.x.com/graphql/abc/HomeTimeline", "{}"),
            None
        );
    }
}
