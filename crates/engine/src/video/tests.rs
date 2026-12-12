use std::sync::Mutex;

use url::form_urlencoded::byte_serialize;

use super::*;

const VARIANT: &str = "https://video.test/clip.mp4";

#[derive(Clone, Copy, PartialEq, Eq)]
enum Host {
    Ranged,
    Whole,
    Refusing,
}

struct Library {
    video: Vec<u8>,
    host: Host,
    calls: Mutex<Vec<(u64, u64)>>,
}

impl Library {
    fn new(length: usize, host: Host) -> Self {
        Self {
            video: (0..length).map(|byte| (byte % 251) as u8).collect(),
            host,
            calls: Mutex::new(Vec::new()),
        }
    }

    fn calls(&self) -> Vec<(u64, u64)> {
        self.calls.lock().unwrap().clone()
    }
}

impl FetchRange for Arc<Library> {
    fn fetch_range(&self, address: &str, first: u64, last: u64) -> Option<Fetched> {
        assert_eq!(address, VARIANT);
        self.calls.lock().unwrap().push((first, last));
        let total = self.video.len() as u64;
        Some(match self.host {
            Host::Refusing => Fetched {
                status: 403,
                content_range: None,
                bytes: b"forbidden".to_vec(),
            },
            Host::Whole => Fetched {
                status: 200,
                content_range: None,
                bytes: self.video.clone(),
            },
            Host::Ranged if first >= total => Fetched {
                status: 416,
                content_range: Some(format!("bytes */{total}")),
                bytes: Vec::new(),
            },
            Host::Ranged => {
                let last = last.min(total - 1);
                Fetched {
                    status: 206,
                    content_range: Some(format!("bytes {first}-{last}/{total}")),
                    bytes: self.video[first as usize..=last as usize].to_vec(),
                }
            }
        })
    }
}

fn first_variant(variants: &[String], _: u32) -> Option<String> {
    variants.first().cloned()
}

fn refusing(_: &[String], _: u32) -> Option<String> {
    None
}

fn uri(size: u32, density: f64) -> String {
    let variant: String = byte_serialize(VARIANT.as_bytes()).collect();
    format!("video://localhost/?variant={variant}&size={size}&density={density}")
}

fn stream(length: usize, host: Host) -> (VideoStream<Arc<Library>>, Arc<Library>) {
    let library = Arc::new(Library::new(length, host));
    (
        VideoStream::new(first_variant, Arc::clone(&library)),
        library,
    )
}

fn header(response: &Response<Vec<u8>>, name: tauri::http::HeaderName) -> &str {
    response
        .headers()
        .get(name)
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default()
}

#[test]
fn a_byte_range_names_its_first_and_last_byte() {
    assert_eq!(
        ByteRange::parse("bytes=0-1"),
        Some(ByteRange::Between(0, 1))
    );
    assert_eq!(
        ByteRange::parse(" bytes=200 - 499 "),
        Some(ByteRange::Between(200, 499))
    );
    assert_eq!(ByteRange::parse("bytes=1024-"), Some(ByteRange::From(1024)));
    assert_eq!(ByteRange::parse("bytes=-500"), Some(ByteRange::Last(500)));
}

#[test]
fn a_malformed_backward_or_multiple_range_is_ignored() {
    for header in [
        "bytes=",
        "bytes=-",
        "bytes=9-3",
        "bytes=0-1,4-5",
        "items=0-1",
        "bytes=a-b",
    ] {
        assert_eq!(ByteRange::parse(header), None, "{header}");
    }
}

#[test]
fn a_content_range_names_its_bytes_and_the_total_length() {
    assert_eq!(content_range("bytes 0-1/5000"), Some((Some((0, 1)), 5000)));
    assert_eq!(content_range("bytes */5000"), Some((None, 5000)));
    assert_eq!(content_range("bytes 0-1/*"), None);
}

#[test]
fn the_probe_for_two_bytes_answers_partial_content_with_the_total_length() {
    let (stream, _) = stream(5000, Host::Ranged);
    let response = stream.respond(&uri(640, 2.0), Some("bytes=0-1"));
    assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(response.body(), &vec![0, 1]);
    assert_eq!(header(&response, CONTENT_RANGE), "bytes 0-1/5000");
    assert_eq!(header(&response, CONTENT_LENGTH), "2");
    assert_eq!(header(&response, CONTENT_TYPE), "video/mp4");
    assert_eq!(header(&response, ACCEPT_RANGES), "bytes");
    assert_eq!(header(&response, CACHE_CONTROL), "no-store");
}

#[test]
fn an_open_range_is_answered_with_at_most_one_chunk() {
    let length = VIDEO_CHUNK as usize * 3;
    let (stream, _) = stream(length, Host::Ranged);
    let response = stream.respond(&uri(640, 2.0), Some("bytes=0-"));
    assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(response.body().len() as u64, VIDEO_CHUNK);
    assert_eq!(
        header(&response, CONTENT_RANGE),
        format!("bytes 0-{}/{length}", VIDEO_CHUNK - 1)
    );
}

#[test]
fn the_chunk_fetched_for_the_probe_answers_the_next_request_from_memory() {
    let (stream, library) = stream(VIDEO_CHUNK as usize * 2, Host::Ranged);
    stream.serve(&uri(640, 2.0), Some("bytes=0-1")).unwrap();
    let segment = stream.serve(&uri(640, 2.0), Some("bytes=0-")).unwrap();
    assert_eq!(segment.last, VIDEO_CHUNK - 1);
    assert_eq!(library.calls(), [(0, VIDEO_CHUNK - 1)]);
}

#[test]
fn consecutive_ranges_reassemble_the_whole_video() {
    let length = VIDEO_CHUNK as usize * 2 + 777;
    let (stream, library) = stream(length, Host::Ranged);
    let mut played = Vec::new();
    let mut first = 0;
    while first < length as u64 {
        let segment = stream
            .serve(&uri(640, 2.0), Some(&format!("bytes={first}-")))
            .unwrap();
        assert_eq!(segment.first, first);
        assert_eq!(segment.total, length as u64);
        played.extend(segment.bytes);
        first = segment.last + 1;
    }
    assert_eq!(played, library.video);
    assert_eq!(library.calls().len(), 3);
}

#[test]
fn a_range_that_crosses_a_chunk_ends_at_the_chunk() {
    let (stream, _) = stream(VIDEO_CHUNK as usize * 2, Host::Ranged);
    let segment = stream
        .serve(
            &uri(640, 2.0),
            Some(&format!("bytes={}-{}", VIDEO_CHUNK - 10, VIDEO_CHUNK + 10)),
        )
        .unwrap();
    assert_eq!(
        (segment.first, segment.last),
        (VIDEO_CHUNK - 10, VIDEO_CHUNK - 1)
    );
}

#[test]
fn a_request_without_a_range_starts_at_the_first_byte() {
    let (stream, _) = stream(300, Host::Ranged);
    let response = stream.respond(&uri(640, 2.0), None);
    assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(header(&response, CONTENT_RANGE), "bytes 0-299/300");
    assert_eq!(response.body().len(), 300);
}

#[test]
fn a_suffix_range_reads_the_end_of_the_video() {
    let (stream, library) = stream(VIDEO_CHUNK as usize + 100, Host::Ranged);
    let segment = stream.serve(&uri(640, 2.0), Some("bytes=-50")).unwrap();
    assert_eq!(
        (segment.first, segment.last, segment.total),
        (VIDEO_CHUNK + 50, VIDEO_CHUNK + 99, VIDEO_CHUNK + 100)
    );
    assert_eq!(segment.bytes, library.video[VIDEO_CHUNK as usize + 50..]);
}

#[test]
fn a_range_past_the_end_is_not_satisfiable_and_names_the_length() {
    let (stream, _) = stream(300, Host::Ranged);
    for range in ["bytes=300-", "bytes=5000-6000", "bytes=-0"] {
        let response = stream.respond(&uri(640, 2.0), Some(range));
        assert_eq!(
            response.status(),
            StatusCode::RANGE_NOT_SATISFIABLE,
            "{range}"
        );
        assert_eq!(header(&response, CONTENT_RANGE), "bytes */300", "{range}");
        assert!(response.body().is_empty());
    }
}

#[test]
fn a_host_that_ignores_ranges_is_still_served_one_chunk_at_a_time() {
    let length = VIDEO_CHUNK as usize + 10;
    let (stream, library) = stream(length, Host::Whole);
    let segment = stream
        .serve(&uri(640, 2.0), Some(&format!("bytes={VIDEO_CHUNK}-")))
        .unwrap();
    assert_eq!(segment.bytes, library.video[VIDEO_CHUNK as usize..]);
    assert_eq!(segment.total, length as u64);
}

#[test]
fn a_refusing_host_answers_bad_gateway() {
    let (stream, _) = stream(300, Host::Refusing);
    let response = stream.respond(&uri(640, 2.0), Some("bytes=0-1"));
    assert_eq!(response.status(), StatusCode::BAD_GATEWAY);
    assert!(response.body().is_empty());
}

#[test]
fn a_video_off_the_allowed_host_is_refused_before_any_download() {
    let library = Arc::new(Library::new(300, Host::Ranged));
    let stream = VideoStream::new(refusing, Arc::clone(&library));
    let response = stream.respond(&uri(640, 2.0), Some("bytes=0-1"));
    assert_eq!(response.status(), StatusCode::FORBIDDEN);
    assert!(library.calls().is_empty());
}

#[test]
fn a_malformed_request_is_refused_before_any_download() {
    let (stream, library) = stream(300, Host::Ranged);
    for uri in [
        "video://localhost/?size=640&density=2",
        &format!("video://localhost/?variant={VARIANT}&density=2"),
        &format!("video://localhost/?variant={VARIANT}&size=640&density=40"),
        "not a uri",
    ] {
        assert_eq!(
            stream.respond(uri, None).status(),
            StatusCode::BAD_REQUEST,
            "{uri}"
        );
    }
    assert!(library.calls().is_empty());
}

#[test]
fn the_variant_is_chosen_from_the_pixels_the_video_covers() {
    let request = VideoRequest::parse(&uri(640, 1.5)).unwrap();
    assert_eq!(request.pixels(), 960);
    assert_eq!(request.variants(), [VARIANT]);
}

#[test]
fn memory_keeps_only_the_most_recent_chunks_within_its_budget() {
    let chunk = |first: u64| Chunk {
        first,
        total: 1000,
        bytes: Arc::new(vec![0; 100]),
    };
    let mut chunks = Chunks::new(250);
    chunks.insert(VARIANT, 0, chunk(0));
    chunks.insert(VARIANT, 1, chunk(100));
    assert!(chunks.get(VARIANT, 0).is_some());
    chunks.insert(VARIANT, 2, chunk(200));
    assert!(chunks.get(VARIANT, 1).is_none());
    assert!(chunks.get(VARIANT, 0).is_some());
    assert!(chunks.get(VARIANT, 2).is_some());
}
