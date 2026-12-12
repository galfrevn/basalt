mod chunks;
mod error;
mod range;
mod request;
#[cfg(test)]
mod tests;

use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use tauri::http::header::{
    ACCEPT_RANGES, CACHE_CONTROL, CONTENT_LENGTH, CONTENT_RANGE, CONTENT_TYPE, HeaderValue,
};
use tauri::http::{Response, StatusCode};

use error::VideoError;
use request::VideoRequest;

use chunks::{Chunk, Chunks};
use range::{ByteRange, content_range};

const VIDEO_CHUNK: u64 = 1024 * 1024;
const VIDEO_MEMORY: u64 = 32 * 1024 * 1024;
const PARTIAL: u16 = 206;
const WHOLE: u16 = 200;
const UNSATISFIABLE: u16 = 416;
const CONTENT: &str = "video/mp4";
const BYTES: &str = "bytes";
const UNCACHED: &str = "no-store";

pub trait FetchRange: Send + Sync + 'static {
    fn fetch_range(&self, address: &str, first: u64, last: u64) -> Option<Fetched>;
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Fetched {
    pub status: u16,
    pub content_range: Option<String>,
    pub bytes: Vec<u8>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct Segment {
    bytes: Vec<u8>,
    first: u64,
    last: u64,
    total: u64,
}

pub struct VideoStream<F: FetchRange> {
    variant: fn(&[String], u32) -> Option<String>,
    fetcher: F,
    chunks: Mutex<Chunks>,
}

impl<F: FetchRange> VideoStream<F> {
    pub fn new(variant: fn(&[String], u32) -> Option<String>, fetcher: F) -> Self {
        Self {
            variant,
            fetcher,
            chunks: Mutex::new(Chunks::new(VIDEO_MEMORY)),
        }
    }

    pub fn respond(&self, uri: &str, range: Option<&str>) -> Response<Vec<u8>> {
        response(self.serve(uri, range))
    }

    fn serve(&self, uri: &str, range: Option<&str>) -> Result<Segment, VideoError> {
        let request = VideoRequest::parse(uri)?;
        let address =
            (self.variant)(request.variants(), request.pixels()).ok_or(VideoError::Refused)?;
        let wanted = range
            .and_then(ByteRange::parse)
            .unwrap_or(ByteRange::From(0));
        let first = match wanted {
            ByteRange::From(first) | ByteRange::Between(first, _) => first,
            ByteRange::Last(length) => {
                let total = self.chunk(&address, 0)?.total;
                if length == 0 {
                    return Err(VideoError::Unsatisfiable { total });
                }
                total.saturating_sub(length)
            }
        };
        let chunk = self.chunk(&address, first / VIDEO_CHUNK)?;
        if first > chunk.last() {
            return Err(VideoError::Unsatisfiable { total: chunk.total });
        }
        let last = match wanted {
            ByteRange::Between(_, last) => last.min(chunk.last()),
            ByteRange::From(_) | ByteRange::Last(_) => chunk.last(),
        };
        let offset = |byte: u64| (byte - chunk.first) as usize;
        Ok(Segment {
            bytes: chunk.bytes[offset(first)..=offset(last)].to_vec(),
            first,
            last,
            total: chunk.total,
        })
    }

    fn lock(&self) -> MutexGuard<'_, Chunks> {
        self.chunks.lock().unwrap_or_else(PoisonError::into_inner)
    }

    fn chunk(&self, address: &str, index: u64) -> Result<Chunk, VideoError> {
        if let Some(chunk) = self.lock().get(address, index) {
            return Ok(chunk);
        }
        let first = index * VIDEO_CHUNK;
        let fetched = self
            .fetcher
            .fetch_range(address, first, first + VIDEO_CHUNK - 1)
            .ok_or(VideoError::Unavailable)?;
        let chunk = read(fetched, first)?;
        self.lock().insert(address, index, chunk.clone());
        Ok(chunk)
    }
}

fn read(fetched: Fetched, first: u64) -> Result<Chunk, VideoError> {
    let Fetched {
        status,
        content_range: header,
        bytes,
    } = fetched;
    let described = header.as_deref().and_then(content_range);
    match (status, described) {
        (PARTIAL, Some((Some((start, end)), total)))
            if start == first
                && !bytes.is_empty()
                && end - start + 1 == bytes.len() as u64
                && end < total =>
        {
            Ok(Chunk {
                first,
                total,
                bytes: Arc::new(bytes),
            })
        }
        (WHOLE, _) => {
            let total = bytes.len() as u64;
            if first >= total {
                return Err(VideoError::Unsatisfiable { total });
            }
            let end = total.min(first + VIDEO_CHUNK);
            Ok(Chunk {
                first,
                total,
                bytes: Arc::new(bytes[first as usize..end as usize].to_vec()),
            })
        }
        (UNSATISFIABLE, Some((None, total))) => Err(VideoError::Unsatisfiable { total }),
        _ => Err(VideoError::Unavailable),
    }
}

fn status(error: VideoError) -> StatusCode {
    match error {
        VideoError::Malformed => StatusCode::BAD_REQUEST,
        VideoError::Refused => StatusCode::FORBIDDEN,
        VideoError::Unavailable => StatusCode::BAD_GATEWAY,
        VideoError::Unsatisfiable { .. } => StatusCode::RANGE_NOT_SATISFIABLE,
    }
}

fn span(bytes: String, total: u64) -> HeaderValue {
    HeaderValue::from_maybe_shared(format!("{BYTES} {bytes}/{total}"))
        .unwrap_or_else(|_| HeaderValue::from_static(BYTES))
}

fn response(result: Result<Segment, VideoError>) -> Response<Vec<u8>> {
    let mut response = match result {
        Ok(Segment {
            bytes,
            first,
            last,
            total,
        }) => {
            let length = bytes.len();
            let mut response = Response::new(bytes);
            *response.status_mut() = StatusCode::PARTIAL_CONTENT;
            let headers = response.headers_mut();
            headers.insert(CONTENT_TYPE, HeaderValue::from_static(CONTENT));
            headers.insert(CONTENT_LENGTH, HeaderValue::from(length));
            headers.insert(CONTENT_RANGE, span(format!("{first}-{last}"), total));
            response
        }
        Err(error) => {
            let mut response = Response::new(Vec::new());
            *response.status_mut() = status(error);
            if let VideoError::Unsatisfiable { total } = error {
                response
                    .headers_mut()
                    .insert(CONTENT_RANGE, span(String::from("*"), total));
            }
            response
        }
    };
    let headers = response.headers_mut();
    headers.insert(ACCEPT_RANGES, HeaderValue::from_static(BYTES));
    headers.insert(CACHE_CONTROL, HeaderValue::from_static(UNCACHED));
    response
}
