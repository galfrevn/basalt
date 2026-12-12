use std::fs;
use std::path::Path;

use basalt_contract::Contract;
use basalt_model::{ActionKind, Confirmation, PostIdentifier, Site};

mod support;
use support::post_entry;

const POST: &str = "1910000000000000002";
const MARKED_ADDRESS: &str = "https://api.x.com/graphql/hash/TweetResultByRestId?variables=%7B%22tweetId%22%3A%221910000000000000002%22%7D";

fn fixture(folder: &str, name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures")
        .join(folder)
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn address(operation: &str, variables: &str) -> String {
    let encoded: String = url::form_urlencoded::byte_serialize(variables.as_bytes()).collect();
    format!("https://x.com/i/api/graphql/hash/{operation}?variables={encoded}")
}

fn post_address(operation: &str) -> String {
    address(
        operation,
        &format!(r#"{{"tweet_id":"{POST}","dark_request":false}}"#),
    )
}

fn confirm(address: &str, name: &str) -> Option<Confirmation> {
    Contract.confirm(address, &fixture("actions", name))
}

fn succeeded(kind: ActionKind) -> Option<Confirmation> {
    Some(Confirmation::Succeeded {
        kind,
        identifier: PostIdentifier(String::from(POST)),
    })
}

#[test]
fn each_answered_mutation_confirms_its_action_for_its_post() {
    let cases = [
        ("FavoriteTweet", "like", ActionKind::Like),
        ("UnfavoriteTweet", "unlike", ActionKind::Unlike),
        ("CreateRetweet", "repost", ActionKind::Repost),
        ("CreateBookmark", "bookmark", ActionKind::Bookmark),
        ("DeleteBookmark", "unbookmark", ActionKind::RemoveBookmark),
    ];
    for (operation, name, kind) in cases {
        assert_eq!(
            confirm(&post_address(operation), name),
            succeeded(kind),
            "{operation}"
        );
    }
}

#[test]
fn an_undone_repost_is_confirmed_for_its_source_post() {
    let address = address(
        "DeleteRetweet",
        &format!(r#"{{"source_tweet_id":"{POST}"}}"#),
    );
    assert_eq!(confirm(&address, "undo"), succeeded(ActionKind::UndoRepost));
}

#[test]
fn a_mutation_answered_with_errors_is_a_failure() {
    assert_eq!(
        confirm(&post_address("FavoriteTweet"), "refused"),
        Some(Confirmation::Failed {
            kind: ActionKind::Like,
            identifier: PostIdentifier(String::from(POST)),
        })
    );
}

#[test]
fn a_mutation_answered_with_something_unreadable_is_a_failure() {
    assert_eq!(
        Contract.confirm(&post_address("CreateBookmark"), "<html>busy</html>"),
        Some(Confirmation::Failed {
            kind: ActionKind::Bookmark,
            identifier: PostIdentifier(String::from(POST)),
        })
    );
}

#[test]
fn a_mutation_without_its_post_is_not_a_confirmation() {
    let address = address("FavoriteTweet", r#"{"dark_request":false}"#);
    assert_eq!(confirm(&address, "like"), None);
}

#[test]
fn a_reading_operation_is_not_a_confirmation() {
    assert_eq!(confirm(MARKED_ADDRESS, "marked"), None);
}

#[test]
fn a_created_reply_comes_back_as_a_post_under_its_parent() {
    let address = address(
        "CreateTweet",
        &format!(
            r#"{{"tweet_text":"@brookfern Mine too","reply":{{"in_reply_to_tweet_id":"{POST}","exclude_reply_user_ids":[]}}}}"#
        ),
    );
    let Some(Confirmation::Replied { parent, reply }) = confirm(&address, "reply") else {
        panic!("a reply confirmation");
    };
    assert_eq!(parent, PostIdentifier(String::from(POST)));
    assert_eq!(reply.identifier.0, "1990000000000000002");
    assert_eq!(reply.author.handle, "maravale");
    assert!(!reply.is_liked);
}

#[test]
fn a_reply_that_was_refused_fails_for_its_parent() {
    let address = address(
        "CreateTweet",
        &format!(r#"{{"reply":{{"in_reply_to_tweet_id":"{POST}"}}}}"#),
    );
    assert_eq!(
        confirm(&address, "refused"),
        Some(Confirmation::Failed {
            kind: ActionKind::Reply,
            identifier: PostIdentifier(String::from(POST)),
        })
    );
}

#[test]
fn a_new_post_that_is_not_a_reply_is_not_a_confirmation() {
    let address = address("CreateTweet", r#"{"tweet_text":"hello"}"#);
    assert_eq!(confirm(&address, "reply"), None);
}

#[test]
fn the_reader_state_of_a_post_is_read_from_its_perspective_and_legacy_fields() {
    let capture = Contract
        .read(MARKED_ADDRESS, &fixture("actions", "marked"))
        .expect("the post parses")
        .expect("a capture");
    let post = &post_entry(&capture.page.entries[0]).post;
    assert!(post.is_liked);
    assert!(post.is_reposted);
    assert!(post.is_bookmarked);
}

#[test]
fn a_post_without_reader_state_is_neither_liked_reposted_nor_bookmarked() {
    let capture = Contract
        .read(MARKED_ADDRESS, &fixture("conversation", "post"))
        .expect("the post parses")
        .expect("a capture");
    let post = &post_entry(&capture.page.entries[0]).post;
    assert!(!post.is_liked && !post.is_reposted && !post.is_bookmarked);
}

#[test]
fn the_hook_watches_every_mutation_and_the_actor_is_one_expression() {
    let hook = Contract.hook().expect("the hook builds");
    for name in [
        "FavoriteTweet",
        "UnfavoriteTweet",
        "CreateRetweet",
        "DeleteRetweet",
        "CreateBookmark",
        "DeleteBookmark",
        "CreateTweet",
    ] {
        assert!(hook.contains(&format!("\"{name}\"")), "{name}");
    }
    let actor = Contract.actor();
    assert!(actor.starts_with("(action) =>"));
    assert!(!actor.ends_with(';'));
}
