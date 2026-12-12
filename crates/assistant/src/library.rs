use basalt_model::{HomeTab, Post, PostIdentifier};

pub trait Library {
    fn post(&self, identifier: &PostIdentifier) -> Option<Post>;
    fn parent(&self, identifier: &PostIdentifier) -> Option<Post>;
    fn conversation(&self, identifier: &PostIdentifier) -> Vec<Post>;
    fn missed(&self, tab: HomeTab) -> Vec<Post>;
}
