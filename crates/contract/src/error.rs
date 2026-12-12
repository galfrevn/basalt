#[derive(Debug, thiserror::Error)]
pub enum ContractError {
    #[error("failed to parse the response: {0}")]
    InvalidJson(#[from] serde_json::Error),
    #[error("the surface cannot be reached with {0}")]
    Unreachable(&'static str),
}
