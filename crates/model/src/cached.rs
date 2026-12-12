use crate::Post;

#[derive(Clone, Debug, PartialEq)]
pub enum CachedPost {
    Post(Post),
    Conversation(Vec<Post>),
}
