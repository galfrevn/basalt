use std::time::Duration;

pub const READING: Duration = Duration::from_secs(20);
pub const RESIDENT: Duration = Duration::from_secs(300);

pub trait Refresh {
    fn is_signed_in(&self) -> bool;
    fn is_home(&self) -> bool;
    fn is_paused(&self) -> bool;
    fn scroll_to_top(&self) -> bool;
}

pub fn interval(is_window_visible: bool) -> Duration {
    if is_window_visible { READING } else { RESIDENT }
}

pub fn is_due(since: Duration, is_window_visible: bool) -> bool {
    since >= interval(is_window_visible)
}

pub fn refresh(target: &impl Refresh) -> bool {
    if !(target.is_signed_in() && target.is_home()) || target.is_paused() {
        return false;
    }
    target.scroll_to_top()
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use super::*;

    struct Double {
        is_signed_in: bool,
        is_home: bool,
        is_paused: bool,
        can_scroll: bool,
        scrolls: Cell<u32>,
    }

    impl Double {
        fn new() -> Self {
            Self {
                is_signed_in: true,
                is_home: true,
                is_paused: false,
                can_scroll: true,
                scrolls: Cell::new(0),
            }
        }
    }

    impl Refresh for Double {
        fn is_signed_in(&self) -> bool {
            self.is_signed_in
        }

        fn is_home(&self) -> bool {
            self.is_home
        }

        fn is_paused(&self) -> bool {
            self.is_paused
        }

        fn scroll_to_top(&self) -> bool {
            self.scrolls.set(self.scrolls.get() + 1);
            self.can_scroll
        }
    }

    #[test]
    fn a_signed_in_home_asks_the_site_for_newer_posts() {
        let double = Double::new();
        assert!(refresh(&double));
        assert_eq!(double.scrolls.get(), 1);
    }

    #[test]
    fn nothing_is_asked_while_signed_out() {
        let double = Double {
            is_signed_in: false,
            ..Double::new()
        };
        assert!(!refresh(&double));
        assert_eq!(double.scrolls.get(), 0);
    }

    #[test]
    fn nothing_is_asked_away_from_home() {
        let double = Double {
            is_home: false,
            ..Double::new()
        };
        assert!(!refresh(&double));
        assert_eq!(double.scrolls.get(), 0);
    }

    #[test]
    fn nothing_is_asked_while_the_reader_paused_the_feed() {
        let double = Double {
            is_paused: true,
            ..Double::new()
        };
        assert!(!refresh(&double));
        assert_eq!(double.scrolls.get(), 0);
    }

    #[test]
    fn a_scroll_that_fails_is_reported_without_retrying() {
        let double = Double {
            can_scroll: false,
            ..Double::new()
        };
        assert!(!refresh(&double));
        assert_eq!(double.scrolls.get(), 1);
    }

    #[test]
    fn a_window_the_reader_is_looking_at_is_refreshed_every_twenty_seconds() {
        assert_eq!(interval(true), READING);
        assert!(is_due(READING, true));
        assert!(!is_due(READING - Duration::from_millis(1), true));
    }

    #[test]
    fn a_closed_window_is_refreshed_once_every_five_minutes() {
        assert_eq!(interval(false), RESIDENT);
        assert!(is_due(RESIDENT, false));
        assert!(!is_due(READING, false));
    }
}
