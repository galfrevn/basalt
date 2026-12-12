use thiserror::Error;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Error)]
pub enum ImageError {
    #[error("the image request is malformed")]
    Malformed,
    #[error("the image is not on an allowed media host")]
    Refused,
    #[error("the image could not be fetched")]
    Unavailable,
}
