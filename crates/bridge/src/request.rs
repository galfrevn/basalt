use basalt_model::PostIdentifier;

use crate::Surface;

#[derive(Debug, PartialEq, Eq)]
pub enum Request {
    Feed(Surface),
    Post(PostIdentifier),
    Surfaces,
}

impl TryFrom<&str> for Request {
    type Error = ();

    fn try_from(path: &str) -> Result<Self, Self::Error> {
        if path == "/v1/surfaces" {
            Ok(Self::Surfaces)
        } else if let Some(surface) = path.strip_prefix("/v1/feed?surface=") {
            Ok(Self::Feed(surface.parse()?))
        } else if let Some(identifier) = path.strip_prefix("/v1/post/") {
            if identifier.is_empty() || identifier.contains(['/', '?', '#']) {
                Err(())
            } else {
                Ok(Self::Post(PostIdentifier(identifier.to_string())))
            }
        } else {
            Err(())
        }
    }
}
