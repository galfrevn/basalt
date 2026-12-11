pub const ATTEMPTS: u32 = 2;

pub trait Pursuit {
    fn is_waiting(&self) -> bool;
    fn scroll(&self) -> bool;
    fn wait(&self);
    fn give_up(&self);
}

pub fn pursue(pursuit: &impl Pursuit) {
    for _ in 0..ATTEMPTS {
        if !pursuit.is_waiting() {
            return;
        }
        if !pursuit.scroll() {
            break;
        }
        pursuit.wait();
    }
    if pursuit.is_waiting() {
        pursuit.give_up();
    }
}

#[cfg(test)]
mod tests {
    use std::cell::{Cell, RefCell};

    use super::*;

    struct Double {
        answered_after: Option<u32>,
        can_scroll: bool,
        scrolls: Cell<u32>,
        steps: RefCell<Vec<&'static str>>,
    }

    impl Double {
        fn new(answered_after: Option<u32>, can_scroll: bool) -> Self {
            Self {
                answered_after,
                can_scroll,
                scrolls: Cell::new(0),
                steps: RefCell::new(Vec::new()),
            }
        }

        fn steps(&self) -> Vec<&'static str> {
            self.steps.borrow().clone()
        }
    }

    impl Pursuit for Double {
        fn is_waiting(&self) -> bool {
            self.answered_after
                .is_none_or(|scrolls| self.scrolls.get() < scrolls)
        }

        fn scroll(&self) -> bool {
            self.scrolls.set(self.scrolls.get() + 1);
            self.steps.borrow_mut().push("scroll");
            self.can_scroll
        }

        fn wait(&self) {
            self.steps.borrow_mut().push("wait");
        }

        fn give_up(&self) {
            self.steps.borrow_mut().push("give up");
        }
    }

    #[test]
    fn a_page_that_answers_the_first_scroll_needs_nothing_more() {
        let double = Double::new(Some(1), true);
        pursue(&double);
        assert_eq!(double.steps(), ["scroll", "wait"]);
    }

    #[test]
    fn a_page_that_answers_the_second_scroll_stops_the_pursuit() {
        let double = Double::new(Some(2), true);
        pursue(&double);
        assert_eq!(double.steps(), ["scroll", "wait", "scroll", "wait"]);
    }

    #[test]
    fn a_page_that_never_comes_is_tried_once_more_before_giving_up() {
        let double = Double::new(None, true);
        pursue(&double);
        assert_eq!(
            double.steps(),
            ["scroll", "wait", "scroll", "wait", "give up"]
        );
    }

    #[test]
    fn a_scroll_that_fails_gives_up_at_once() {
        let double = Double::new(None, false);
        pursue(&double);
        assert_eq!(double.steps(), ["scroll", "give up"]);
    }
}
