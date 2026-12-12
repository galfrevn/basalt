pub trait Refresh {
    fn is_signed_in(&self) -> bool;
    fn is_home(&self) -> bool;
    fn is_visible(&self) -> bool;
    fn scroll_to_top(&self) -> bool;
}

pub fn refresh(target: &impl Refresh) -> bool {
    if !(target.is_signed_in() && target.is_home() && target.is_visible()) {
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
        is_visible: bool,
        can_scroll: bool,
        scrolls: Cell<u32>,
    }

    impl Double {
        fn new() -> Self {
            Self {
                is_signed_in: true,
                is_home: true,
                is_visible: true,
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

        fn is_visible(&self) -> bool {
            self.is_visible
        }

        fn scroll_to_top(&self) -> bool {
            self.scrolls.set(self.scrolls.get() + 1);
            self.can_scroll
        }
    }

    #[test]
    fn a_signed_in_home_that_is_visible_asks_the_site_for_newer_posts() {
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
    fn nothing_is_asked_while_the_window_is_hidden() {
        let double = Double {
            is_visible: false,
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
}
