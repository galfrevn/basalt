use basalt_model::{ActionKind, Confirmation, PostIdentifier};

use crate::address::operation;
use crate::post::build_post;
use crate::wire::mutation::{MutationData, MutationResponse, MutationVariables};
use crate::wire::tweet::TweetResult;

const MUTATIONS: &[(&str, ActionKind)] = &[
    ("FavoriteTweet", ActionKind::Like),
    ("UnfavoriteTweet", ActionKind::Unlike),
    ("CreateRetweet", ActionKind::Repost),
    ("DeleteRetweet", ActionKind::UndoRepost),
    ("CreateBookmark", ActionKind::Bookmark),
    ("DeleteBookmark", ActionKind::RemoveBookmark),
    ("CreateTweet", ActionKind::Reply),
];

pub(crate) fn names() -> impl Iterator<Item = &'static str> {
    MUTATIONS.iter().map(|(name, _)| *name)
}

pub(crate) fn confirm(address: &str, body: &str) -> Option<Confirmation> {
    let (name, request) = operation(address)?;
    let kind = MUTATIONS
        .iter()
        .find(|(candidate, _)| *candidate == name)
        .map(|(_, kind)| *kind)?;
    let identifier = PostIdentifier(target(kind, request.variables())?);
    let data = serde_json::from_str::<MutationResponse>(body)
        .ok()
        .and_then(|response| response.data)
        .unwrap_or_default();
    Some(match kind {
        ActionKind::Reply => replied(identifier, data),
        _ if is_done(kind, &data) => Confirmation::Succeeded { kind, identifier },
        _ => Confirmation::Failed { kind, identifier },
    })
}

fn target(kind: ActionKind, variables: MutationVariables) -> Option<String> {
    match kind {
        ActionKind::Reply => variables.reply?.parent,
        ActionKind::UndoRepost => variables.source.or(variables.post),
        _ => variables.post,
    }
}

fn is_done(kind: ActionKind, data: &MutationData) -> bool {
    match kind {
        ActionKind::Like => data.liked.is_some(),
        ActionKind::Unlike => data.unliked.is_some(),
        ActionKind::Repost => data.reposted.is_some(),
        ActionKind::UndoRepost => data.unreposted.is_some(),
        ActionKind::Bookmark => data.bookmarked.is_some(),
        ActionKind::RemoveBookmark => data.unbookmarked.is_some(),
        ActionKind::Reply => data.created.is_some(),
    }
}

fn replied(parent: PostIdentifier, data: MutationData) -> Confirmation {
    let Some(created) = data.created else {
        return Confirmation::Failed {
            kind: ActionKind::Reply,
            identifier: parent,
        };
    };
    let reply = created
        .tweet_results
        .and_then(|results| results.result)
        .as_ref()
        .and_then(TweetResult::tweet)
        .and_then(|tweet| build_post(tweet, true));
    match reply {
        Some(reply) => Confirmation::Replied {
            parent,
            reply: Box::new(reply),
        },
        None => Confirmation::Succeeded {
            kind: ActionKind::Reply,
            identifier: parent,
        },
    }
}
