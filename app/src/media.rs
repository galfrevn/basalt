use std::sync::Arc;

use basalt_engine::{ImageError, ImageRequest};
use tauri::http::header::{ACCESS_CONTROL_ALLOW_ORIGIN, CACHE_CONTROL, CONTENT_TYPE, HeaderValue};
use tauri::http::{Request, Response, StatusCode};
use tauri::{Manager, Runtime, UriSchemeContext, UriSchemeResponder};

use crate::Images;

pub const SCHEME: &str = "media";
const LIFETIME: &str = "public, max-age=31536000, immutable";
const ANY_ORIGIN: &str = "*";

fn status(error: ImageError) -> StatusCode {
    match error {
        ImageError::Malformed => StatusCode::BAD_REQUEST,
        ImageError::Refused => StatusCode::FORBIDDEN,
        ImageError::Unavailable => StatusCode::BAD_GATEWAY,
    }
}

fn empty(status: StatusCode) -> Response<Vec<u8>> {
    let mut response = Response::new(Vec::new());
    *response.status_mut() = status;
    response
}

fn respond(images: &Images, uri: &str) -> Response<Vec<u8>> {
    let mut response = match ImageRequest::parse(uri).and_then(|request| images.serve(&request)) {
        Ok(image) => {
            let mut response = Response::new(image.bytes);
            let headers = response.headers_mut();
            headers.insert(
                CONTENT_TYPE,
                HeaderValue::from_static(image.format.content_type()),
            );
            headers.insert(CACHE_CONTROL, HeaderValue::from_static(LIFETIME));
            response
        }
        Err(error) => empty(status(error)),
    };
    response.headers_mut().insert(
        ACCESS_CONTROL_ALLOW_ORIGIN,
        HeaderValue::from_static(ANY_ORIGIN),
    );
    response
}

pub fn handle<R: Runtime>(
    context: UriSchemeContext<'_, R>,
    request: Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    let Some(images) = context
        .app_handle()
        .try_state::<Arc<Images>>()
        .map(|images| Arc::clone(&images))
    else {
        responder.respond(empty(StatusCode::SERVICE_UNAVAILABLE));
        return;
    };
    let uri = request.uri().to_string();
    tauri::async_runtime::spawn_blocking(move || responder.respond(respond(&images, &uri)));
}
