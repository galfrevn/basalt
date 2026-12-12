use basalt_model::PostIdentifier;
use serde::Deserialize;

#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(try_from = "String")]
pub struct PostReference(PostIdentifier);

impl PostReference {
    pub fn identifier(&self) -> &PostIdentifier {
        &self.0
    }
}

impl TryFrom<String> for PostReference {
    type Error = &'static str;

    fn try_from(identifier: String) -> Result<Self, Self::Error> {
        let is_safe = !identifier.is_empty()
            && identifier
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_');
        if is_safe {
            Ok(Self(PostIdentifier(identifier)))
        } else {
            Err("a post identifier contains only letters, digits, hyphens and underscores")
        }
    }
}
