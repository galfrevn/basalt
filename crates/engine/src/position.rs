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

    pub fn flush(&mut self, save: impl FnOnce() -> std::io::Result<()>) -> std::io::Result<()> {
        if self.0.is_some() {
            save()?;
            self.clear();
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::Deadline;
    use std::time::{Duration, Instant};

    #[test]
    fn flushing_saves_the_latest_pending_values_once() {
        let mut deadline = Deadline::default();
        deadline.schedule(Instant::now());
        deadline.schedule(Instant::now());
        let mut writes = 0;
        deadline
            .flush(|| {
                writes += 1;
                Ok::<_, std::io::Error>(())
            })
            .unwrap();
        deadline
            .flush(|| {
                writes += 1;
                Ok::<_, std::io::Error>(())
            })
            .unwrap();
        assert_eq!(writes, 1);
        assert_eq!(deadline.remaining(Instant::now()), None);
    }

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
