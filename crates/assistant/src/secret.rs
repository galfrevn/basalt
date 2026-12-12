use std::fmt;

use crate::AssistantError;

pub struct Secret(String);

impl Secret {
    pub fn new(value: &str) -> Result<Self, AssistantError> {
        let value = value.trim();
        if value.is_empty() || !value.bytes().all(|byte| byte.is_ascii_graphic()) {
            return Err(AssistantError::InvalidKey);
        }
        Ok(Self(value.to_string()))
    }

    pub fn expose(&self) -> &str {
        &self.0
    }
}

impl fmt::Debug for Secret {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str("Secret")
    }
}

#[cfg(test)]
mod tests {
    use super::Secret;
    use crate::AssistantError;

    #[test]
    fn a_key_is_trimmed_and_never_printed() {
        let secret = Secret::new("  fake-key-for-tests \n").unwrap();
        assert_eq!(secret.expose(), "fake-key-for-tests");
        assert_eq!(format!("{secret:?}"), "Secret");
    }

    #[test]
    fn a_key_that_could_break_a_header_is_refused() {
        for value in ["", "   ", "fake\r\nInjected: yes", "fake key", "fake\u{e9}"] {
            assert_eq!(Secret::new(value).unwrap_err(), AssistantError::InvalidKey);
        }
    }
}
