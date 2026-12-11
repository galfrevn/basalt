#[derive(Debug, thiserror::Error)]
pub enum ContractError {
    #[error("failed to parse the response: {0}")]
    InvalidJson(#[from] serde_json::Error),
    #[error("failed to parse the date: {0}")]
    InvalidDate(String),
    #[error("failed to parse the address: {0}")]
    InvalidAddress(#[from] url::ParseError),
}
