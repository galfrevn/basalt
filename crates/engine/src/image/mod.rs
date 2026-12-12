mod error;
mod format;
mod key;
mod request;
mod shelf;
#[cfg(test)]
mod tests;

use std::collections::{HashMap, HashSet, VecDeque};
use std::fs::{self, File};
use std::io::Read;
use std::path::PathBuf;
use std::sync::{Arc, Condvar, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::SystemTime;

pub use error::ImageError;
pub use format::ImageFormat;
pub use request::ImageRequest;
pub(crate) use request::{DENSITIES, LARGEST_SIZE};

use key::Key;
use shelf::Shelf;

pub const IMAGE_BUDGET: u64 = 512 * 1024 * 1024;
const PREFETCH_DOWNLOADS: usize = 4;

pub trait Fetch: Send + Sync + 'static {
    fn fetch(&self, address: &str) -> Option<Vec<u8>>;
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Image {
    pub bytes: Vec<u8>,
    pub format: ImageFormat,
}

impl Image {
    fn recognize(bytes: Vec<u8>) -> Option<Self> {
        ImageFormat::sniff(&bytes).map(|format| Self { bytes, format })
    }
}

pub struct ImageCache<F: Fetch> {
    folder: PathBuf,
    budget: u64,
    variant: fn(&str, u32) -> Option<String>,
    fetcher: F,
    state: Mutex<State>,
}

#[derive(Default)]
struct State {
    shelf: Option<Shelf>,
    flights: HashMap<Key, Arc<Flight>>,
    queue: VecDeque<String>,
    workers: usize,
}

#[derive(Default)]
struct Flight {
    outcome: Mutex<Option<Result<Image, ImageError>>>,
    landed: Condvar,
}

impl Flight {
    fn wait(&self) -> Result<Image, ImageError> {
        let mut outcome = self.outcome.lock().unwrap_or_else(PoisonError::into_inner);
        loop {
            if let Some(result) = outcome.as_ref() {
                return result.clone();
            }
            outcome = self
                .landed
                .wait(outcome)
                .unwrap_or_else(PoisonError::into_inner);
        }
    }

    fn land(&self, result: Result<Image, ImageError>) {
        *self.outcome.lock().unwrap_or_else(PoisonError::into_inner) = Some(result);
        self.landed.notify_all();
    }
}

enum Claim {
    Shelved,
    Wait(Arc<Flight>),
    Lead(Arc<Flight>),
}

impl<F: Fetch> ImageCache<F> {
    pub fn new(
        folder: PathBuf,
        budget: u64,
        variant: fn(&str, u32) -> Option<String>,
        fetcher: F,
    ) -> Self {
        Self {
            folder,
            budget,
            variant,
            fetcher,
            state: Mutex::default(),
        }
    }

    pub fn serve(&self, request: &ImageRequest) -> Result<Image, ImageError> {
        let address =
            (self.variant)(request.address(), request.pixels()).ok_or(ImageError::Refused)?;
        let key = Key::of(&address);
        loop {
            match self.claim(key) {
                Claim::Shelved => {
                    if let Some(image) = self.read(key) {
                        return Ok(image);
                    }
                }
                Claim::Wait(flight) => return flight.wait(),
                Claim::Lead(flight) => {
                    let result = self.fetch(&address, key);
                    flight.land(result.clone());
                    return result;
                }
            }
        }
    }

    pub fn prefetch(self: &Arc<Self>, requests: &[ImageRequest]) {
        let mut seen = HashSet::new();
        let wanted: Vec<String> = requests
            .iter()
            .filter_map(|request| (self.variant)(request.address(), request.pixels()))
            .filter(|address| seen.insert(address.clone()))
            .collect();
        let starting = {
            let mut state = self.lock();
            let State {
                shelf,
                flights,
                queue,
                workers,
            } = &mut *state;
            let shelf = shelf.get_or_insert_with(|| Shelf::load(&self.folder));
            *queue = wanted
                .into_iter()
                .filter(|address| {
                    let key = Key::of(address);
                    !shelf.contains(key) && !flights.contains_key(&key)
                })
                .collect();
            let starting = PREFETCH_DOWNLOADS.saturating_sub(*workers).min(queue.len());
            *workers += starting;
            starting
        };
        for _ in 0..starting {
            let images = Arc::clone(self);
            let spawned = thread::Builder::new()
                .name("image prefetch".into())
                .spawn(move || images.download_queued());
            if spawned.is_err() {
                self.lock().workers -= 1;
            }
        }
    }

    fn download_queued(&self) {
        while let Some(address) = self.next_queued() {
            let key = Key::of(&address);
            if let Claim::Lead(flight) = self.claim(key) {
                flight.land(self.fetch(&address, key));
            }
        }
    }

    fn next_queued(&self) -> Option<String> {
        let mut state = self.lock();
        let next = state.queue.pop_front();
        if next.is_none() {
            state.workers -= 1;
        }
        next
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn claim(&self, key: Key) -> Claim {
        let mut state = self.lock();
        let shelf = state.shelf.get_or_insert_with(|| Shelf::load(&self.folder));
        if shelf.contains(key) {
            return Claim::Shelved;
        }
        if let Some(flight) = state.flights.get(&key) {
            return Claim::Wait(Arc::clone(flight));
        }
        let flight = Arc::new(Flight::default());
        state.flights.insert(key, Arc::clone(&flight));
        Claim::Lead(flight)
    }

    fn read(&self, key: Key) -> Option<Image> {
        let image = File::open(self.folder.join(key.file_name()))
            .and_then(|mut file| {
                let mut bytes = Vec::new();
                file.read_to_end(&mut bytes)?;
                file.set_modified(SystemTime::now()).ok();
                Ok(bytes)
            })
            .ok()
            .and_then(Image::recognize);
        let mut state = self.lock();
        if let Some(shelf) = state.shelf.as_mut() {
            match image {
                Some(_) => shelf.touch(key),
                None => shelf.remove(key),
            }
        }
        image
    }

    fn fetch(&self, address: &str, key: Key) -> Result<Image, ImageError> {
        let result = self
            .fetcher
            .fetch(address)
            .and_then(Image::recognize)
            .ok_or(ImageError::Unavailable);
        let stored = result.as_ref().ok().and_then(|image| {
            self.store(key, &image.bytes)
                .inspect_err(|_| log::warn!("image cache could not store an image"))
                .ok()
        });
        let evicted = {
            let mut state = self.lock();
            state.flights.remove(&key);
            match (stored, state.shelf.as_mut()) {
                (Some(bytes), Some(shelf)) => {
                    shelf.insert(key, bytes);
                    shelf.evict(self.budget)
                }
                _ => Vec::new(),
            }
        };
        if !evicted.is_empty() {
            log::debug!("image cache evicted {} images", evicted.len());
        }
        for key in evicted {
            fs::remove_file(self.folder.join(key.file_name())).ok();
        }
        result
    }

    fn store(&self, key: Key, bytes: &[u8]) -> std::io::Result<u64> {
        fs::create_dir_all(&self.folder)?;
        let partial = self.folder.join(key.partial_name());
        fs::write(&partial, bytes)?;
        fs::rename(&partial, self.folder.join(key.file_name()))?;
        Ok(bytes.len() as u64)
    }
}
