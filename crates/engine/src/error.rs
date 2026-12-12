use thiserror::Error;

#[derive(Debug, Error)]
pub enum EngineError {
    #[error("no signed-in session")]
    SignedOut,
    #[error("the site webview is not attached yet")]
    Unattached,
    #[error("the site address is invalid")]
    Address(#[from] url::ParseError),
    #[error(transparent)]
    Tauri(#[from] tauri::Error),
    #[error("the site could not prepare its script")]
    Site,
    #[error("the surface cannot be reached")]
    Unreachable,
    #[error("the post is no longer in a feed")]
    PostUnavailable,
    #[error(transparent)]
    Script(#[from] serde_json::Error),
    #[error(transparent)]
    Storage(#[from] std::io::Error),
}
