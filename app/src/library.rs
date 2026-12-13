use basalt_assistant::Library;
use basalt_model::{CachedPost, HomeTab, Post, PostIdentifier};

use crate::cache::Cached;

impl Library for Cached {
    fn post(&self, identifier: &PostIdentifier) -> Option<Post> {
        self.0.active().post(identifier).ok().flatten()
    }

    fn parent(&self, identifier: &PostIdentifier) -> Option<Post> {
        self.0.active().parent(identifier).ok().flatten()
    }

    fn conversation(&self, identifier: &PostIdentifier) -> Vec<Post> {
        match self.0.active().cached_post(identifier) {
            Ok(Some(CachedPost::Conversation(posts))) => posts,
            Ok(Some(CachedPost::Post(post))) => vec![*post],
            _ => Vec::new(),
        }
    }

    fn missed(&self, tab: HomeTab) -> Vec<Post> {
        self.0.active().missed(tab).unwrap_or_default()
    }
}
