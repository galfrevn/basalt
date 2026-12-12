use std::sync::Arc;
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::thread;
use std::time::{Duration, Instant};

use url::form_urlencoded::byte_serialize;

use super::*;

const HOST: &str = "https://media.test/";
const IMAGE_BYTES: usize = 100;

fn bucketed(address: &str, pixels: u32) -> Option<String> {
    let bucket = if pixels <= 100 { "small" } else { "large" };
    address
        .starts_with(HOST)
        .then(|| format!("{address}?size={bucket}"))
}

fn exact(address: &str, pixels: u32) -> Option<String> {
    Some(format!("{address}?pixels={pixels}"))
}

fn jpeg(length: usize) -> Vec<u8> {
    let mut bytes = vec![0xFF, 0xD8, 0xFF, 0xE0];
    bytes.resize(length, 0);
    bytes
}

#[derive(Clone, Default)]
struct Recorder {
    calls: Arc<Mutex<Vec<String>>>,
    hold: Duration,
    body: Option<Vec<u8>>,
    active: Arc<AtomicUsize>,
    busiest: Arc<AtomicUsize>,
}

impl Recorder {
    fn holding(hold: Duration) -> Self {
        Self {
            hold,
            ..Self::default()
        }
    }

    fn answering(body: Vec<u8>) -> Self {
        Self {
            body: Some(body),
            ..Self::default()
        }
    }

    fn calls(&self) -> Vec<String> {
        self.calls.lock().unwrap().clone()
    }

    fn busiest(&self) -> usize {
        self.busiest.load(Ordering::SeqCst)
    }
}

impl Fetch for Recorder {
    fn fetch(&self, address: &str) -> Option<Vec<u8>> {
        self.calls.lock().unwrap().push(address.to_owned());
        let active = self.active.fetch_add(1, Ordering::SeqCst) + 1;
        self.busiest.fetch_max(active, Ordering::SeqCst);
        thread::sleep(self.hold);
        self.active.fetch_sub(1, Ordering::SeqCst);
        Some(self.body.clone().unwrap_or_else(|| jpeg(IMAGE_BYTES)))
    }
}

fn request(address: &str, size: u32, density: &str) -> ImageRequest {
    let encoded: String = byte_serialize(address.as_bytes()).collect();
    ImageRequest::parse(&format!(
        "media://localhost/?address={encoded}&size={size}&density={density}"
    ))
    .unwrap()
}

fn cache(folder: &std::path::Path, budget: u64, fetcher: Recorder) -> ImageCache<Recorder> {
    ImageCache::new(folder.to_path_buf(), budget, bucketed, fetcher)
}

fn stored_files(folder: &std::path::Path) -> usize {
    fs::read_dir(folder).map_or(0, |entries| entries.count())
}

#[test]
fn a_cached_image_is_served_from_disk_without_fetching_again() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let first = cache(folder.path(), IMAGE_BUDGET, fetcher.clone())
        .serve(&request("https://media.test/a", 40, "2"))
        .unwrap();
    let reopened = cache(folder.path(), IMAGE_BUDGET, fetcher.clone());
    let second = reopened
        .serve(&request("https://media.test/a", 40, "2"))
        .unwrap();
    assert_eq!(first, second);
    assert_eq!(second.format, ImageFormat::Jpeg);
    assert_eq!(fetcher.calls(), ["https://media.test/a?size=small"]);
}

#[test]
fn requests_whose_sizes_share_a_variant_share_one_download() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let images = cache(folder.path(), IMAGE_BUDGET, fetcher.clone());
    images
        .serve(&request("https://media.test/a", 20, "2"))
        .unwrap();
    images
        .serve(&request("https://media.test/a", 48, "2"))
        .unwrap();
    images
        .serve(&request("https://media.test/a", 300, "2"))
        .unwrap();
    assert_eq!(
        fetcher.calls(),
        [
            "https://media.test/a?size=small",
            "https://media.test/a?size=large"
        ]
    );
    assert_eq!(stored_files(folder.path()), 2);
}

#[test]
fn the_requested_size_is_multiplied_by_the_device_density() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let images = ImageCache::new(
        folder.path().to_path_buf(),
        IMAGE_BUDGET,
        exact,
        fetcher.clone(),
    );
    images
        .serve(&request("https://media.test/a", 40, "2"))
        .unwrap();
    images
        .serve(&request("https://media.test/a", 41, "1.5"))
        .unwrap();
    assert_eq!(
        fetcher.calls(),
        [
            "https://media.test/a?pixels=80",
            "https://media.test/a?pixels=62"
        ]
    );
}

#[test]
fn concurrent_requests_for_one_image_share_one_download() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::holding(Duration::from_millis(200));
    let images = cache(folder.path(), IMAGE_BUDGET, fetcher.clone());
    let served: Vec<Result<Image, ImageError>> = thread::scope(|scope| {
        let readers: Vec<_> = (0..8)
            .map(|_| scope.spawn(|| images.serve(&request("https://media.test/a", 40, "2"))))
            .collect();
        readers
            .into_iter()
            .map(|reader| reader.join().unwrap())
            .collect()
    });
    assert_eq!(fetcher.calls().len(), 1);
    assert!(
        served
            .iter()
            .all(|image| image.as_ref().map(|image| image.bytes.len()) == Ok(IMAGE_BYTES))
    );
}

#[test]
fn the_least_recently_used_image_is_evicted_when_the_budget_is_exceeded() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let images = cache(folder.path(), 250, fetcher.clone());
    let first = request("https://media.test/first", 40, "2");
    let second = request("https://media.test/second", 40, "2");
    let third = request("https://media.test/third", 40, "2");
    images.serve(&first).unwrap();
    images.serve(&second).unwrap();
    images.serve(&first).unwrap();
    images.serve(&third).unwrap();
    assert_eq!(stored_files(folder.path()), 2);
    images.serve(&first).unwrap();
    images.serve(&third).unwrap();
    assert_eq!(fetcher.calls().len(), 3);
    images.serve(&second).unwrap();
    assert_eq!(fetcher.calls().len(), 4);
}

#[test]
fn an_image_read_before_a_restart_outlives_an_unread_one() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let first = request("https://media.test/first", 40, "2");
    let second = request("https://media.test/second", 40, "2");
    let third = request("https://media.test/third", 40, "2");
    let before = cache(folder.path(), 250, fetcher.clone());
    before.serve(&first).unwrap();
    before.serve(&second).unwrap();
    thread::sleep(Duration::from_millis(20));
    before.serve(&first).unwrap();
    let after = cache(folder.path(), 250, fetcher.clone());
    after.serve(&third).unwrap();
    after.serve(&first).unwrap();
    assert_eq!(fetcher.calls().len(), 3);
    after.serve(&second).unwrap();
    assert_eq!(fetcher.calls().len(), 4);
}

#[test]
fn an_address_outside_the_media_hosts_is_refused_without_fetching() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let images = cache(folder.path(), IMAGE_BUDGET, fetcher.clone());
    assert_eq!(
        images.serve(&request("https://elsewhere.test/a", 40, "2")),
        Err(ImageError::Refused)
    );
    assert!(fetcher.calls().is_empty());
}

#[test]
fn a_response_that_is_not_an_image_is_neither_served_nor_stored() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::answering(b"<html>not found</html>".to_vec());
    let images = cache(folder.path(), IMAGE_BUDGET, fetcher.clone());
    assert_eq!(
        images.serve(&request("https://media.test/a", 40, "2")),
        Err(ImageError::Unavailable)
    );
    assert_eq!(stored_files(folder.path()), 0);
}

#[test]
fn a_malformed_request_is_rejected() {
    for uri in [
        "media://localhost/?size=40&density=2",
        "media://localhost/?address=https%3A%2F%2Fmedia.test%2Fa&density=2",
        "media://localhost/?address=https%3A%2F%2Fmedia.test%2Fa&size=0&density=2",
        "media://localhost/?address=https%3A%2F%2Fmedia.test%2Fa&size=40&density=NaN",
        "media://localhost/?address=https%3A%2F%2Fmedia.test%2Fa&size=40&density=100",
        "not a uri",
    ] {
        assert_eq!(
            ImageRequest::parse(uri),
            Err(ImageError::Malformed),
            "{uri}"
        );
    }
}

fn shared(folder: &std::path::Path, fetcher: Recorder) -> Arc<ImageCache<Recorder>> {
    Arc::new(cache(folder, IMAGE_BUDGET, fetcher))
}

fn wait_until(condition: impl Fn() -> bool) {
    let deadline = Instant::now() + Duration::from_secs(5);
    while !condition() {
        assert!(Instant::now() < deadline, "the condition never held");
        thread::sleep(Duration::from_millis(2));
    }
}

fn settle(images: &ImageCache<Recorder>) {
    wait_until(|| {
        let state = images.lock();
        state.workers == 0 && state.queue.is_empty()
    });
}

fn numbered(count: usize, prefix: &str) -> Vec<ImageRequest> {
    (0..count)
        .map(|number| request(&format!("https://media.test/{prefix}{number}"), 40, "2"))
        .collect()
}

#[test]
fn a_prefetched_image_is_served_from_disk_without_fetching_again() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let images = shared(folder.path(), fetcher.clone());
    images.prefetch(&[request("https://media.test/a", 40, "2")]);
    settle(&images);
    images
        .serve(&request("https://media.test/a", 40, "2"))
        .unwrap();
    assert_eq!(fetcher.calls(), ["https://media.test/a?size=small"]);
    assert_eq!(stored_files(folder.path()), 1);
}

#[test]
fn prefetching_downloads_at_most_four_images_at_once() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::holding(Duration::from_millis(40));
    let images = shared(folder.path(), fetcher.clone());
    images.prefetch(&numbered(10, "a"));
    settle(&images);
    assert_eq!(fetcher.calls().len(), 10);
    assert_eq!(fetcher.busiest(), PREFETCH_DOWNLOADS);
}

#[test]
fn a_newer_prefetch_drops_the_images_still_waiting_in_line() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::holding(Duration::from_millis(60));
    let images = shared(folder.path(), fetcher.clone());
    images.prefetch(&numbered(8, "a"));
    wait_until(|| fetcher.calls().len() == PREFETCH_DOWNLOADS);
    images.prefetch(&[request("https://media.test/b", 40, "2")]);
    settle(&images);
    let mut calls = fetcher.calls();
    calls.sort();
    assert_eq!(
        calls,
        [
            "https://media.test/a0?size=small",
            "https://media.test/a1?size=small",
            "https://media.test/a2?size=small",
            "https://media.test/a3?size=small",
            "https://media.test/b?size=small",
        ]
    );
}

#[test]
fn prefetching_skips_images_on_disk_repeats_and_addresses_outside_the_media_hosts() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::default();
    let images = shared(folder.path(), fetcher.clone());
    images
        .serve(&request("https://media.test/a", 40, "2"))
        .unwrap();
    images.prefetch(&[
        request("https://media.test/a", 30, "2"),
        request("https://elsewhere.test/a", 40, "2"),
        request("https://media.test/b", 40, "2"),
        request("https://media.test/b", 20, "2"),
    ]);
    settle(&images);
    assert_eq!(
        fetcher.calls(),
        [
            "https://media.test/a?size=small",
            "https://media.test/b?size=small"
        ]
    );
}

#[test]
fn an_image_shown_while_it_is_prefetched_shares_its_download() {
    let folder = tempfile::tempdir().unwrap();
    let fetcher = Recorder::holding(Duration::from_millis(60));
    let images = shared(folder.path(), fetcher.clone());
    images.prefetch(&[request("https://media.test/a", 40, "2")]);
    wait_until(|| fetcher.calls().len() == 1);
    let shown = images.serve(&request("https://media.test/a", 40, "2"));
    settle(&images);
    assert!(shown.is_ok());
    assert_eq!(fetcher.calls().len(), 1);
}
