use crate::Post;

#[derive(Clone, Debug, PartialEq)]
pub enum CachedPost {
    Post(Box<Post>),
    Conversation(Vec<Post>),
}
