use std::io;

use basalt_model::AssistantFailure;
use thiserror::Error;

#[derive(Clone, Debug, Error, PartialEq, Eq)]
pub enum AssistantError {
    #[error("the reader has not agreed to send posts to this provider")]
    ConsentRequired { address: String },
    #[error("no key is saved for the remote provider")]
    MissingKey,
    #[error("no model is chosen")]
    MissingModel,
    #[error("the key has characters a key cannot have")]
    InvalidKey,
    #[error("the provider address is not allowed")]
    InvalidAddress,
    #[error("the posts are not loaded")]
    NothingToRead,
    #[error("the provider cannot be reached")]
    Unreachable,
    #[error("the provider took too long")]
    TimedOut,
    #[error("the provider refused the key")]
    Unauthorized,
    #[error("the provider is limiting requests")]
    RateLimited,
    #[error("the provider answered with status {0}")]
    Rejected(u16),
    #[error("the provider answer could not be read")]
    Malformed,
    #[error("the provider stopped the answer")]
    Interrupted,
    #[error("the keychain answered with status {0}")]
    Keychain(i32),
}

impl AssistantError {
    pub(crate) fn connecting(error: &io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::TimedOut | io::ErrorKind::WouldBlock => Self::TimedOut,
            _ => Self::Unreachable,
        }
    }

    pub(crate) fn reading(error: &io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::TimedOut | io::ErrorKind::WouldBlock => Self::TimedOut,
            io::ErrorKind::InvalidData => Self::Malformed,
            _ => Self::Interrupted,
        }
    }

    pub(crate) fn status(status: u16) -> Option<Self> {
        match status {
            200..=299 => None,
            401 | 403 => Some(Self::Unauthorized),
            429 => Some(Self::RateLimited),
            _ => Some(Self::Rejected(status)),
        }
    }
}

impl From<AssistantError> for AssistantFailure {
    fn from(error: AssistantError) -> Self {
        match error {
            AssistantError::ConsentRequired { address } => Self::ConsentRequired { address },
            AssistantError::MissingKey => Self::MissingKey,
            AssistantError::MissingModel => Self::MissingModel,
            AssistantError::InvalidKey => Self::InvalidKey,
            AssistantError::InvalidAddress => Self::InvalidAddress,
            AssistantError::NothingToRead => Self::NothingToRead,
            AssistantError::Unreachable => Self::Unreachable,
            AssistantError::TimedOut => Self::TimedOut,
            AssistantError::Unauthorized => Self::Unauthorized,
            AssistantError::RateLimited => Self::RateLimited,
            AssistantError::Rejected(status) => Self::Rejected { status },
            AssistantError::Malformed => Self::Malformed,
            AssistantError::Interrupted => Self::Interrupted,
            AssistantError::Keychain(_) => Self::Keychain,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::AssistantError;

    #[test]
    fn statuses_name_the_reason_a_provider_refused() {
        assert_eq!(AssistantError::status(200), None);
        assert_eq!(
            AssistantError::status(401),
            Some(AssistantError::Unauthorized)
        );
        assert_eq!(
            AssistantError::status(429),
            Some(AssistantError::RateLimited)
        );
        assert_eq!(
            AssistantError::status(503),
            Some(AssistantError::Rejected(503))
        );
    }
}
