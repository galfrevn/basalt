use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Instant;

pub struct Startup {
    started: Instant,
    is_painted: AtomicBool,
}

impl Startup {
    pub fn new(started: Instant) -> Self {
        Self {
            started,
            is_painted: AtomicBool::new(false),
        }
    }

    pub fn mark(&self, operation: &str) {
        log::info!(
            "startup {operation} elapsed_ms={}",
            self.started.elapsed().as_millis()
        );
    }

    pub fn painted(&self) {
        if !self.is_painted.swap(true, Ordering::Relaxed) {
            self.mark("first post painted");
        }
    }
}
