use std::sync::{Condvar, Mutex, PoisonError};
use std::time::{Duration, Instant};

pub const FRAME: Duration = Duration::from_micros(8_333);

#[derive(Default)]
pub struct Delivery {
    is_requested: Mutex<bool>,
    requested: Condvar,
}

impl Delivery {
    pub fn request(&self) {
        *self
            .is_requested
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = true;
        self.requested.notify_one();
    }

    pub fn wait(&self, patience: Duration) -> bool {
        let is_requested = self
            .is_requested
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        let (is_requested, _) = self
            .requested
            .wait_timeout_while(is_requested, patience, |is_requested| !*is_requested)
            .unwrap_or_else(PoisonError::into_inner);
        *is_requested
    }

    pub fn take(&self) {
        *self
            .is_requested
            .lock()
            .unwrap_or_else(PoisonError::into_inner) = false;
    }
}

pub fn delay(sent: Option<Instant>, now: Instant) -> Duration {
    sent.map_or(Duration::ZERO, |sent| {
        (sent + FRAME).saturating_duration_since(now)
    })
}

#[cfg(test)]
mod tests {
    use std::time::{Duration, Instant};

    use super::{Delivery, FRAME, delay};

    #[test]
    fn the_first_change_and_a_change_after_a_quiet_frame_are_sent_at_once() {
        let now = Instant::now();
        assert_eq!(delay(None, now), Duration::ZERO);
        assert_eq!(delay(Some(now), now + FRAME * 2), Duration::ZERO);
    }

    #[test]
    fn a_change_right_after_a_delivery_waits_for_the_rest_of_the_frame() {
        let sent = Instant::now();
        assert_eq!(
            delay(Some(sent), sent + Duration::from_millis(2)),
            FRAME - Duration::from_millis(2)
        );
    }

    #[test]
    fn a_request_is_kept_until_it_is_taken() {
        let delivery = Delivery::default();
        assert!(!delivery.wait(Duration::ZERO));
        delivery.request();
        delivery.request();
        assert!(delivery.wait(Duration::ZERO));
        assert!(delivery.wait(Duration::ZERO));
        delivery.take();
        assert!(!delivery.wait(Duration::ZERO));
    }
}
