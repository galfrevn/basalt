use basalt_model::{AssistantTask, Post};

use crate::{AssistantError, Library};

#[derive(Clone, Debug, PartialEq)]
pub enum Request {
    Explain {
        post: Box<Post>,
        parent: Option<Box<Post>>,
    },
    Summarize {
        posts: Vec<Post>,
    },
    Translate {
        post: Box<Post>,
    },
    Missed {
        posts: Vec<Post>,
    },
}

impl Request {
    pub fn resolve(task: &AssistantTask, library: &dyn Library) -> Result<Self, AssistantError> {
        let request = match task {
            AssistantTask::Explain { post } => Self::Explain {
                parent: library.parent(post).map(Box::new),
                post: Box::new(library.post(post).ok_or(AssistantError::NothingToRead)?),
            },
            AssistantTask::Summarize { post } => Self::Summarize {
                posts: library.conversation(post),
            },
            AssistantTask::Translate { post } => Self::Translate {
                post: Box::new(library.post(post).ok_or(AssistantError::NothingToRead)?),
            },
            AssistantTask::Missed { tab } => Self::Missed {
                posts: library.missed(*tab),
            },
        };
        match &request {
            Self::Summarize { posts } | Self::Missed { posts } if posts.is_empty() => {
                Err(AssistantError::NothingToRead)
            }
            _ => Ok(request),
        }
    }

    pub fn operation(&self) -> &'static str {
        match self {
            Self::Explain { .. } => "explain",
            Self::Summarize { .. } => "summarize",
            Self::Translate { .. } => "translate",
            Self::Missed { .. } => "missed",
        }
    }
}
