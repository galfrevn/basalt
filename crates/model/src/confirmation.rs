use crate::{ActionKind, Post, PostIdentifier};

#[derive(Clone, Debug, PartialEq)]
pub enum Confirmation {
    Succeeded {
        kind: ActionKind,
        identifier: PostIdentifier,
    },
    Failed {
        kind: ActionKind,
        identifier: PostIdentifier,
    },
    Replied {
        parent: PostIdentifier,
        reply: Box<Post>,
    },
}
