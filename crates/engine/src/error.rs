use thiserror::Error;

#[derive(Debug, Error)]
pub enum EngineError {
    #[error("the site webview is not attached yet")]
    Unattached,
    #[error("the site address is invalid")]
    Address(#[from] url::ParseError),
    #[error(transparent)]
    Tauri(#[from] tauri::Error),
    #[error(transparent)]
    Storage(#[from] std::io::Error),
}
