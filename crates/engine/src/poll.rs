use std::time::{Duration, Instant};

use basalt_model::Connection;

pub const UNREAD_INTERVAL: Duration = Duration::from_secs(300);
pub const UNREAD_PATIENCE: Duration = Duration::from_secs(30);

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Count {
    Wait,
    Open,
    Reload,
}

pub struct Inactive {
    pub connection: Connection,
    pub is_window_visible: bool,
    pub is_attached: bool,
    pub started: Instant,
    pub asked_at: Option<Instant>,
}

pub fn count(inactive: &Inactive, now: Instant) -> Count {
    if inactive.connection != Connection::Online || !inactive.is_window_visible {
        return Count::Wait;
    }
    match inactive.asked_at {
        None => {
            if now.duration_since(inactive.started) < UNREAD_PATIENCE {
                Count::Wait
            } else if inactive.is_attached {
                Count::Reload
            } else {
                Count::Open
            }
        }
        Some(asked_at) if now.duration_since(asked_at) >= UNREAD_INTERVAL => {
            if inactive.is_attached {
                Count::Reload
            } else {
                Count::Open
            }
        }
        Some(_) => Count::Wait,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn inactive(started: Instant) -> Inactive {
        Inactive {
            connection: Connection::Online,
            is_window_visible: true,
            is_attached: false,
            started,
            asked_at: None,
        }
    }

    #[test]
    fn an_account_nobody_is_reading_opens_its_page_once_the_app_has_settled() {
        let started = Instant::now();
        assert_eq!(count(&inactive(started), started), Count::Wait);
        assert_eq!(
            count(&inactive(started), started + UNREAD_PATIENCE),
            Count::Open
        );
    }

    #[test]
    fn an_account_whose_page_is_already_open_is_asked_again_only_after_the_interval() {
        let started = Instant::now();
        let asked = Inactive {
            is_attached: true,
            asked_at: Some(started),
            ..inactive(started)
        };
        assert_eq!(count(&asked, started + UNREAD_INTERVAL / 2), Count::Wait);
        assert_eq!(count(&asked, started + UNREAD_INTERVAL), Count::Reload);
    }

    #[test]
    fn nothing_is_asked_while_the_connection_is_lost() {
        let started = Instant::now();
        for connection in [Connection::Offline, Connection::Reconnecting] {
            let lost = Inactive {
                connection,
                ..inactive(started)
            };
            assert_eq!(count(&lost, started + UNREAD_INTERVAL), Count::Wait);
        }
    }

    #[test]
    fn nothing_is_asked_while_the_window_is_hidden() {
        let started = Instant::now();
        let hidden = Inactive {
            is_window_visible: false,
            ..inactive(started)
        };
        assert_eq!(count(&hidden, started + UNREAD_INTERVAL), Count::Wait);
    }
}
