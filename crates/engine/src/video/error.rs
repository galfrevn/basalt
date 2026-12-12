use thiserror::Error;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Error)]
pub enum VideoError {
    #[error("the video request is malformed")]
    Malformed,
    #[error("no variant of the video is on the allowed video host")]
    Refused,
    #[error("the video could not be fetched")]
    Unavailable,
    #[error("the requested bytes lie past the end of the video")]
    Unsatisfiable { total: u64 },
}
