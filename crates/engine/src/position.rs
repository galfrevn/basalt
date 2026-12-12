use std::time::{Duration, Instant};

#[derive(Default)]
pub struct Deadline(Option<Instant>);

impl Deadline {
    pub fn schedule(&mut self, now: Instant) -> bool {
        let is_new = self.0.is_none();
        self.0 = Some(now + Duration::from_secs(1));
        is_new
    }

    pub fn remaining(&self, now: Instant) -> Option<Duration> {
        self.0.map(|time| time.saturating_duration_since(now))
    }

    pub fn clear(&mut self) {
        self.0 = None;
    }
}

#[cfg(test)]
mod tests {
    use super::Deadline;
    use std::time::{Duration, Instant};

    #[test]
    fn repeated_positions_wait_one_second_after_the_latest_change() {
        let start = Instant::now();
        let mut deadline = Deadline::default();
        assert!(deadline.schedule(start));
        assert!(!deadline.schedule(start + Duration::from_millis(700)));
        assert_eq!(
            deadline.remaining(start + Duration::from_secs(1)),
            Some(Duration::from_millis(700))
        );
        assert_eq!(
            deadline.remaining(start + Duration::from_millis(1700)),
            Some(Duration::ZERO)
        );
        deadline.clear();
        assert!(deadline.schedule(start + Duration::from_millis(1700)));
        assert_eq!(
            deadline.remaining(start + Duration::from_millis(2699)),
            Some(Duration::from_millis(1))
        );
    }
}
