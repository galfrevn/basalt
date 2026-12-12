use basalt_model::{Entry, EntryIdentifier, PostEntry, PostIdentifier};

use crate::post::{author_of, build_post};
use crate::wire::timeline::{WireEntry, WireEntryContent, WireItemContent};
use crate::wire::tweet::{TweetResult, TweetResults};

const PROMOTED_PREFIX: &str = "promoted-";

pub(crate) fn build_entries(entry: &WireEntry) -> Vec<Entry> {
    match &entry.content {
        WireEntryContent::Item { content } => build_entry(&entry.identifier, content)
            .into_iter()
            .collect(),
        WireEntryContent::Module { items } => items
            .iter()
            .filter_map(|item| item.0.as_ref())
            .filter_map(|item| build_entry(&item.identifier, &item.item.content))
            .collect(),
        WireEntryContent::Cursor { .. } | WireEntryContent::Unknown => Vec::new(),
    }
}

fn build_entry(identifier: &str, content: &WireItemContent) -> Option<Entry> {
    let WireItemContent::Tweet {
        tweet_results,
        promoted_metadata,
    } = content
    else {
        return None;
    };
    build_tweet_entry(identifier, tweet_results, promoted_metadata.is_some())
}

pub(crate) fn build_tweet_entry(
    identifier: &str,
    tweet_results: &TweetResults,
    has_promoted_metadata: bool,
) -> Option<Entry> {
    let tweet = tweet_results.result.as_ref()?.tweet()?;
    let original = tweet
        .legacy
        .as_ref()
        .and_then(|legacy| legacy.retweeted_status_results.as_ref())
        .and_then(|results| results.result.as_ref())
        .and_then(TweetResult::tweet);
    let (post, reposted_by) = match original {
        Some(original) => (build_post(original, true)?, author_of(tweet)),
        None => (build_post(tweet, true)?, None),
    };
    Some(Entry::Post(PostEntry {
        identifier: EntryIdentifier(identifier.to_string()),
        reply_to: original
            .unwrap_or(tweet)
            .legacy
            .as_ref()
            .and_then(|legacy| legacy.reply_to.clone())
            .map(PostIdentifier),
        post,
        reposted_by,
        is_promoted: identifier.starts_with(PROMOTED_PREFIX) || has_promoted_metadata,
        is_pinned: false,
        line: None,
    }))
}
