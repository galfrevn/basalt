#![deny(unused, dead_code)]

mod token;

pub use token::Token;

#[cfg(test)]
mod tests {
    use std::os::unix::fs::PermissionsExt;

    #[test]
    fn a_token_is_private_and_survives_reopening() {
        let folder = tempfile::tempdir().unwrap();
        let first = super::Token::open(folder.path()).unwrap();
        let second = super::Token::open(folder.path()).unwrap();
        assert_eq!(first.value(), second.value());
        assert_eq!(first.value().len(), 64);
        assert!(first.value().bytes().all(|byte| byte.is_ascii_hexdigit()));
        let permissions = std::fs::metadata(folder.path().join("bridge-token"))
            .unwrap()
            .permissions()
            .mode();
        assert_eq!(permissions & 0o777, 0o600);
    }

    #[test]
    fn regeneration_replaces_the_token_on_disk() {
        let folder = tempfile::tempdir().unwrap();
        let mut token = super::Token::open(folder.path()).unwrap();
        let original = token.value().to_string();
        token.regenerate().unwrap();
        assert_ne!(original, token.value());
        assert_eq!(
            token.value(),
            super::Token::open(folder.path()).unwrap().value()
        );
    }
}
