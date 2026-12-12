use std::sync::Arc;

use tauri::http::header::RANGE;
use tauri::http::{Request, Response, StatusCode};
use tauri::{Manager, Runtime, UriSchemeContext, UriSchemeResponder};

use crate::Videos;

pub const SCHEME: &str = "video";

pub fn handle<R: Runtime>(
    context: UriSchemeContext<'_, R>,
    request: Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    let Some(videos) = context
        .app_handle()
        .try_state::<Arc<Videos>>()
        .map(|videos| Arc::clone(&videos))
    else {
        let mut response = Response::new(Vec::new());
        *response.status_mut() = StatusCode::SERVICE_UNAVAILABLE;
        responder.respond(response);
        return;
    };
    let uri = request.uri().to_string();
    let range = request
        .headers()
        .get(RANGE)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    tauri::async_runtime::spawn_blocking(move || {
        responder.respond(videos.respond(&uri, range.as_deref()));
    });
}
