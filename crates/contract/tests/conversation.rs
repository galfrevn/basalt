use std::fs;
use std::path::{Path, PathBuf};

use basalt_contract::conversation::{read_conversation, read_post};
use basalt_model::{Conversation, Cursor, Entry, Fragment, Post, Thread};

mod support;
use support::post_entry;

const FOLDER_VARIABLE: &str = "BASALT_RECORDED";

fn fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/conversation")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn read(name: &str) -> Conversation {
    read_conversation(&fixture(name)).expect("the conversation parses")
}

fn identifiers(entries: &[Entry]) -> Vec<&str> {
    entries
        .iter()
        .map(|entry| post_entry(entry).post.identifier.0.as_str())
        .collect()
}

fn thread<'a>(conversation: &'a Conversation, identifier: &str) -> &'a Thread {
    conversation
        .threads
        .iter()
        .find(|thread| thread.identifier.0 == identifier)
        .unwrap_or_else(|| panic!("the thread {identifier} is in the conversation"))
}

fn cursor(value: &str) -> Option<Cursor> {
    Some(Cursor(String::from(value)))
}

#[test]
fn the_ancestors_come_in_order_above_the_focal_post() {
    let conversation = read("detail");
    assert_eq!(
        identifiers(&conversation.ancestors),
        vec!["1910000000000000001"]
    );
    let focal = conversation.focal.expect("the first page has a focal post");
    let focal = post_entry(&focal);
    assert_eq!(focal.post.identifier.0, "1910000000000000002");
    assert_eq!(focal.post.author.handle, "brookfern");
    assert_eq!(focal.post.counts.replies, 6);
    assert!(!focal.is_promoted);
}

#[test]
fn a_conversation_entry_keeps_its_reply_parent() {
    let body = fixture("detail").replacen(
        "\"legacy\": {",
        "\"legacy\": {\"in_reply_to_status_id_str\": \"123\",",
        1,
    );
    let conversation = read_conversation(&body).expect("the conversation parses");
    assert_eq!(
        post_entry(&conversation.ancestors[0])
            .reply_to
            .as_ref()
            .map(|identifier| identifier.0.as_str()),
        Some("123")
    );
}

#[test]
fn every_reply_thread_keeps_its_posts_in_chain_order() {
    let conversation = read("detail");
    let threads: Vec<(&str, Vec<&str>)> = conversation
        .threads
        .iter()
        .map(|thread| (thread.identifier.0.as_str(), identifiers(&thread.entries)))
        .collect();
    assert_eq!(
        threads,
        vec![
            (
                "conversationthread-1910000000000000010",
                vec!["1910000000000000010", "1910000000000000011"]
            ),
            (
                "conversationthread-1910000000000000020",
                vec!["1910000000000000020"]
            ),
            (
                "conversationthread-1910000000000000030",
                vec!["1910000000000000030"]
            ),
        ]
    );
}

#[test]
fn a_thread_with_more_replies_keeps_its_show_more_cursor() {
    let conversation = read("detail");
    assert_eq!(
        thread(&conversation, "conversationthread-1910000000000000010").more,
        cursor("DAACShowMoreThread0001")
    );
    assert_eq!(
        thread(&conversation, "conversationthread-1910000000000000030").more,
        None
    );
}

#[test]
fn a_promoted_reply_is_marked_promoted() {
    let conversation = read("detail");
    let promoted =
        post_entry(&thread(&conversation, "conversationthread-1910000000000000020").entries[0]);
    assert!(promoted.is_promoted);
    let reply =
        post_entry(&thread(&conversation, "conversationthread-1910000000000000030").entries[0]);
    assert!(!reply.is_promoted);
}

#[test]
fn a_thread_without_a_readable_post_is_dropped_and_the_rest_survives() {
    let conversation = read("detail");
    let unreadable = [
        "conversationthread-1910000000000000040",
        "conversationthread-1910000000000000050",
    ];
    assert!(
        conversation
            .threads
            .iter()
            .all(|thread| !unreadable.contains(&thread.identifier.0.as_str()))
    );
    assert_eq!(conversation.threads.len(), 3);
}

#[test]
fn the_first_page_keeps_the_cursors_for_more_and_lower_quality_replies() {
    let conversation = read("detail");
    assert_eq!(conversation.bottom, cursor("DAACBottom0001"));
    assert_eq!(
        conversation.lower_quality_replies,
        cursor("DAACShowMoreThreadsPrompt0001")
    );
}

#[test]
fn replies_the_site_ranks_high_are_not_lower_quality() {
    let conversation = read("detail");
    assert!(
        conversation
            .threads
            .iter()
            .all(|thread| !thread.is_lower_quality)
    );
}

#[test]
fn a_following_page_has_threads_but_no_focal_post() {
    let conversation = read("more");
    assert!(conversation.focal.is_none());
    assert!(conversation.ancestors.is_empty());
    assert_eq!(conversation.threads.len(), 2);
    assert_eq!(conversation.bottom, cursor("DAACBottom0002"));
    assert_eq!(conversation.lower_quality_replies, None);
}

#[test]
fn replies_added_to_a_thread_keep_that_thread_identifier() {
    let conversation = read("module");
    assert_eq!(conversation.threads.len(), 1);
    let added = &conversation.threads[0];
    assert_eq!(added.identifier.0, "conversationthread-1910000000000000010");
    assert_eq!(identifiers(&added.entries), vec!["1910000000000000012"]);
    assert_eq!(added.more, cursor("DAACShowMoreThread0002"));
    assert!(conversation.focal.is_none());
}

#[test]
fn low_and_abusive_quality_threads_are_marked_lower_quality() {
    let conversation = read("hidden");
    assert_eq!(conversation.threads.len(), 2);
    assert!(
        conversation
            .threads
            .iter()
            .all(|thread| thread.is_lower_quality)
    );
}

#[test]
fn a_conversation_terminated_at_the_bottom_has_no_cursor_for_more() {
    assert_eq!(read("hidden").bottom, None);
}

#[test]
fn the_single_post_reads_like_the_focal_post_of_its_conversation() {
    let post = read_post(&fixture("post"))
        .expect("the post parses")
        .expect("the post is available");
    let focal = read("detail").focal.expect("a focal post");
    assert_eq!(post, post_entry(&focal).post);
    assert_eq!(
        post.text,
        vec![Fragment::Text {
            text: String::from("The small one about mosses, it fits any pocket.")
        }]
    );
}

#[test]
fn an_unavailable_single_post_reads_as_nothing() {
    assert_eq!(
        read_post(&fixture("missing")).expect("the post parses"),
        None
    );
}

#[test]
fn a_response_without_a_conversation_reads_as_empty() {
    assert_eq!(
        read_conversation(r#"{"errors":[{"message":"unavailable"}]}"#)
            .expect("the response parses"),
        Conversation::default()
    );
    assert_eq!(
        read_post(r#"{"data":{}}"#).expect("the response parses"),
        None
    );
}

#[test]
fn a_body_that_is_not_json_is_an_error() {
    assert!(read_conversation("not json").is_err());
    assert!(read_post("not json").is_err());
}

#[derive(Debug, Default)]
struct Totals {
    conversations: usize,
    focal: usize,
    ancestors: usize,
    threads: usize,
    replies: usize,
    promoted: usize,
    threads_with_more: usize,
    lower_quality: usize,
    single_posts: usize,
}

fn has_text(post: &Post) -> bool {
    post.text.iter().any(|fragment| match fragment {
        Fragment::Text { text } | Fragment::Code { text } | Fragment::CodeBlock { text, .. } => {
            !text.trim().is_empty()
        }
        Fragment::Link { .. } | Fragment::Mention { .. } | Fragment::Tag { .. } => true,
    })
}

fn assert_readable(post: &Post, response: &str) {
    assert!(
        !post.author.name.is_empty() && !post.author.handle.is_empty(),
        "a post without an author name in {response}"
    );
    assert!(
        has_text(post) || !post.media.is_empty(),
        "a post without text or media in {response}"
    );
}

fn recordings(folder: &Path, operation: &str) -> Vec<PathBuf> {
    let Ok(listing) = fs::read_dir(folder.join(operation)) else {
        return Vec::new();
    };
    let mut paths: Vec<PathBuf> = listing
        .map(|item| item.expect("a folder item").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect();
    paths.sort();
    paths
}

fn requested_focal(address: &str) -> Option<String> {
    let address = url::Url::parse(address.trim()).expect("the address parses");
    let variables = address.query_pairs().find(|(key, _)| key == "variables")?.1;
    let variables: serde_json::Value =
        serde_json::from_str(&variables).expect("the variables are json");
    if variables.get("withFocalTweet")?.as_bool()? {
        variables.get("focalTweetId")?.as_str().map(String::from)
    } else {
        None
    }
}

#[test]
#[ignore = "set BASALT_RECORDED to the folder of recorded operations and run with --ignored"]
fn every_recorded_conversation_yields_a_readable_structure() {
    let Some(folder) = std::env::var_os(FOLDER_VARIABLE).map(PathBuf::from) else {
        return;
    };
    let mut totals = Totals::default();
    for path in recordings(&folder, "TweetDetail") {
        let response = path.display().to_string();
        let body = fs::read_to_string(&path).expect("the response is readable");
        let address = fs::read_to_string(path.with_extension("address"))
            .expect("the response has its address");
        let conversation = read_conversation(&body).expect("the conversation parses");
        assert_eq!(
            conversation
                .focal
                .as_ref()
                .map(|focal| post_entry(focal).post.identifier.0.clone()),
            requested_focal(&address),
            "the focal post differs from the requested one in {response}"
        );
        assert!(!conversation.threads.is_empty(), "no threads in {response}");
        for entry in conversation.ancestors.iter().chain(&conversation.focal) {
            let entry = post_entry(entry);
            assert_readable(&entry.post, &response);
        }
        for thread in &conversation.threads {
            assert!(!thread.entries.is_empty(), "an empty thread in {response}");
            for entry in &thread.entries {
                let entry = post_entry(entry);
                assert_readable(&entry.post, &response);
                totals.replies += 1;
                totals.promoted += usize::from(entry.is_promoted);
            }
            totals.threads_with_more += usize::from(thread.more.is_some());
            totals.lower_quality += usize::from(thread.is_lower_quality);
        }
        totals.conversations += 1;
        totals.focal += usize::from(conversation.focal.is_some());
        totals.ancestors += conversation.ancestors.len();
        totals.threads += conversation.threads.len();
    }
    for path in recordings(&folder, "TweetResultByRestId") {
        let response = path.display().to_string();
        let body = fs::read_to_string(&path).expect("the response is readable");
        let post = read_post(&body)
            .expect("the post parses")
            .expect("the post is available");
        assert_readable(&post, &response);
        totals.single_posts += 1;
    }
    assert!(
        totals.conversations > 0,
        "no recorded conversations in the folder"
    );
    println!("{totals:?}");
}
