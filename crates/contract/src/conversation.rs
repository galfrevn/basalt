use basalt_model::{Conversation, Cursor, Entry, Post, Thread, ThreadIdentifier};

use crate::entry::build_tweet_entry;
use crate::error::ContractError;
use crate::post::build_post;
use crate::wire::conversation::{
    ConversationResponse, PostResponse, WireConversationContent, WireConversationCursorType,
    WireConversationEntry, WireConversationEntryContent, WireConversationInstruction,
    WireConversationItem, WireDirection, WireEventInfo,
};
use crate::wire::lenient::Lenient;
use crate::wire::tweet::TweetResult;

const POST_PREFIX: &str = "tweet-";
const THREAD_PREFIX: &str = "conversationthread-";

pub fn read_conversation(body: &str) -> Result<Conversation, ContractError> {
    let response: ConversationResponse = serde_json::from_str(body)?;
    let mut conversation = Conversation::default();
    let Some(timeline) = response.data.and_then(|data| data.conversation) else {
        return Ok(conversation);
    };
    let mut posts = Vec::new();
    let mut has_reached_the_end = false;
    for instruction in timeline
        .instructions
        .into_iter()
        .filter_map(|instruction| instruction.0)
    {
        match instruction {
            WireConversationInstruction::AddEntries { entries } => {
                for entry in entries.into_iter().filter_map(|entry| entry.0) {
                    place(&mut conversation, &mut posts, &entry);
                }
            }
            WireConversationInstruction::AddToModule {
                module_identifier,
                module_items,
            } => conversation
                .threads
                .extend(build_thread(&module_identifier, &module_items, None)),
            WireConversationInstruction::Terminate {
                direction: WireDirection::Bottom,
            } => has_reached_the_end = true,
            WireConversationInstruction::Terminate { .. }
            | WireConversationInstruction::Unknown => {}
        }
    }
    conversation.focal = posts.pop();
    conversation.ancestors = posts;
    if has_reached_the_end {
        conversation.bottom = None;
    }
    Ok(conversation)
}

pub fn read_post(body: &str) -> Result<Option<Post>, ContractError> {
    let response: PostResponse = serde_json::from_str(body)?;
    Ok(response
        .data
        .and_then(|data| data.tweet_results)
        .and_then(|results| results.result)
        .as_ref()
        .and_then(TweetResult::tweet)
        .and_then(|tweet| build_post(tweet, true)))
}

fn place(conversation: &mut Conversation, posts: &mut Vec<Entry>, entry: &WireConversationEntry) {
    match &entry.content {
        WireConversationEntryContent::Item {
            content:
                WireConversationContent::Tweet {
                    tweet_results,
                    promoted_metadata,
                },
        } if entry.identifier.starts_with(POST_PREFIX) => posts.extend(build_tweet_entry(
            &entry.identifier,
            tweet_results,
            promoted_metadata.is_some(),
        )),
        WireConversationEntryContent::Item {
            content: WireConversationContent::Cursor { value, cursor_type },
        }
        | WireConversationEntryContent::Cursor { value, cursor_type } => {
            place_cursor(conversation, value, cursor_type);
        }
        WireConversationEntryContent::Module {
            items,
            client_event_info,
        } if entry.identifier.starts_with(THREAD_PREFIX) => conversation.threads.extend(
            build_thread(&entry.identifier, items, client_event_info.as_ref()),
        ),
        WireConversationEntryContent::Item { .. }
        | WireConversationEntryContent::Module { .. }
        | WireConversationEntryContent::Unknown => {}
    }
}

fn place_cursor(
    conversation: &mut Conversation,
    value: &str,
    cursor_type: &WireConversationCursorType,
) {
    let cursor = Some(Cursor(value.to_string()));
    match cursor_type {
        WireConversationCursorType::Bottom => conversation.bottom = cursor,
        WireConversationCursorType::ShowMoreThreads
        | WireConversationCursorType::ShowMoreThreadsPrompt => {
            conversation.lower_quality_replies = cursor;
        }
        WireConversationCursorType::ShowMore | WireConversationCursorType::Other => {}
    }
}

fn build_thread(
    identifier: &str,
    items: &[Lenient<WireConversationItem>],
    module_information: Option<&WireEventInfo>,
) -> Option<Thread> {
    let items: Vec<&WireConversationItem> =
        items.iter().filter_map(|item| item.0.as_ref()).collect();
    let entries: Vec<Entry> = items
        .iter()
        .filter_map(|item| match &item.item.content {
            WireConversationContent::Tweet {
                tweet_results,
                promoted_metadata,
            } => build_tweet_entry(&item.identifier, tweet_results, promoted_metadata.is_some()),
            WireConversationContent::Cursor { .. } | WireConversationContent::Unknown => None,
        })
        .collect();
    if entries.is_empty() {
        return None;
    }
    let more = items.iter().find_map(|item| match &item.item.content {
        WireConversationContent::Cursor {
            value,
            cursor_type: WireConversationCursorType::ShowMore,
        } => Some(Cursor(value.clone())),
        WireConversationContent::Cursor { .. }
        | WireConversationContent::Tweet { .. }
        | WireConversationContent::Unknown => None,
    });
    let is_lower_quality = module_information
        .into_iter()
        .chain(
            items
                .iter()
                .filter_map(|item| item.item.client_event_info.as_ref()),
        )
        .any(WireEventInfo::is_lower_quality);
    Some(Thread {
        identifier: ThreadIdentifier(identifier.to_string()),
        entries,
        more,
        is_lower_quality,
    })
}
