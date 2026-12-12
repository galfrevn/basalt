use std::sync::Arc;
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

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
}

impl Fetch for Recorder {
    fn fetch(&self, address: &str) -> Option<Vec<u8>> {
        self.calls.lock().unwrap().push(address.to_owned());
        thread::sleep(self.hold);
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
