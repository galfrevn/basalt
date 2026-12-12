use basalt_model::Post;

use crate::Summary;

pub enum Response {
    Feed(Vec<Post>),
    Post(Box<Post>),
    Conversation(Vec<Post>),
    Thread(Vec<Post>),
    Surfaces(Vec<Summary>),
}

impl Response {
    pub(crate) fn serialize(&self) -> Result<String, serde_json::Error> {
        match self {
            Self::Feed(posts) | Self::Conversation(posts) | Self::Thread(posts) => {
                serde_json::to_string(
                    &posts
                        .iter()
                        .map(basalt_engine::export_post)
                        .collect::<Vec<_>>(),
                )
            }
            Self::Post(post) => serde_json::to_string(&basalt_engine::export_post(post)),
            Self::Surfaces(summaries) => serde_json::to_string(summaries),
        }
    }
}
