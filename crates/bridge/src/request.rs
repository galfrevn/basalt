use basalt_model::PostIdentifier;

use crate::Surface;

#[derive(Debug, PartialEq, Eq)]
pub enum Request {
    Feed(Surface),
    Post(PostIdentifier),
    Thread(PostIdentifier),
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
            Ok(Self::Post(identifier_of(identifier)?))
        } else if let Some(identifier) = path.strip_prefix("/v1/thread/") {
            Ok(Self::Thread(identifier_of(identifier)?))
        } else {
            Err(())
        }
    }
}

fn identifier_of(segment: &str) -> Result<PostIdentifier, ()> {
    if segment.is_empty() || segment.contains(['/', '?', '#']) {
        Err(())
    } else {
        Ok(PostIdentifier(segment.to_string()))
    }
}
