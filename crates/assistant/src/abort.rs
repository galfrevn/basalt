use std::net::{Shutdown, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, PoisonError};

pub trait Shutter: Send {
    fn shut(&self);
}

impl Shutter for TcpStream {
    fn shut(&self) {
        let _ = self.shutdown(Shutdown::Both);
    }
}

#[derive(Default)]
struct Signal {
    is_aborted: AtomicBool,
    shutter: Mutex<Option<Box<dyn Shutter>>>,
}

#[derive(Clone, Default)]
pub struct Abort(Arc<Signal>);

impl Abort {
    pub fn abort(&self) {
        self.0.is_aborted.store(true, Ordering::Release);
        let shutter = self
            .0
            .shutter
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .take();
        if let Some(shutter) = shutter {
            shutter.shut();
        }
    }

    pub fn is_aborted(&self) -> bool {
        self.0.is_aborted.load(Ordering::Acquire)
    }

    pub fn attach(&self, shutter: Box<dyn Shutter>) {
        let mut slot = self
            .0
            .shutter
            .lock()
            .unwrap_or_else(PoisonError::into_inner);
        if self.is_aborted() {
            shutter.shut();
        } else {
            *slot = Some(shutter);
        }
    }
}
