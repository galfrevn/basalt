use std::fs;
use std::path::{Path, PathBuf};

use basalt_contract::bookmarks::read_bookmarks;
use basalt_model::Cursor;

mod support;
use support::post_entry;

const FOLDER_VARIABLE: &str = "BASALT_RECORDED";

fn fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/bookmarks")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

#[test]
fn a_bookmarks_page_yields_its_posts_in_order() {
    let page = read_bookmarks(&fixture("page")).expect("the page parses");
    let identifiers = page
        .entries
        .iter()
        .map(|entry| post_entry(entry).post.identifier.0.as_str())
        .collect::<Vec<_>>();
    assert_eq!(identifiers, ["1950000000000000001", "1950000000000000002"]);
    let first = post_entry(&page.entries[0]);
    assert_eq!(first.identifier.0, "tweet-1950000000000000001");
    assert_eq!(first.post.author.handle, "adaquill");
    assert_eq!(first.post.counts.bookmarks, 9);
    assert!(!first.is_promoted);
}

#[test]
fn every_post_the_bookmarks_collection_sends_is_saved() {
    let page = read_bookmarks(&fixture("page")).expect("the page parses");
    assert!(!page.entries.is_empty());
    assert!(
        page.entries
            .iter()
            .all(|entry| post_entry(entry).post.is_bookmarked)
    );
}

#[test]
fn a_bookmarks_page_keeps_both_cursors() {
    let page = read_bookmarks(&fixture("page")).expect("the page parses");
    assert_eq!(page.top, Some(Cursor(String::from("HBbTopBookmarks0001"))));
    assert_eq!(
        page.bottom,
        Some(Cursor(String::from("HBbBottomBookmarks0001")))
    );
    assert_eq!(page.requested, None);
}

#[test]
fn an_entry_without_a_post_or_with_a_broken_shape_is_skipped() {
    let page = read_bookmarks(&fixture("page")).expect("the page parses");
    assert!(
        page.entries
            .iter()
            .all(|entry| entry.identifier().0 != "tweet-1950000000000000003")
    );
}

#[test]
fn the_last_bookmarks_page_has_no_posts_but_keeps_its_cursor() {
    let page = read_bookmarks(&fixture("end")).expect("the page parses");
    assert!(page.entries.is_empty());
    assert_eq!(
        page.bottom,
        Some(Cursor(String::from("HBbBottomBookmarks0002")))
    );
}

#[test]
fn a_response_without_bookmarks_is_an_empty_page() {
    let page =
        read_bookmarks(r#"{"errors":[{"message":"rate limited"}]}"#).expect("the response parses");
    assert!(page.entries.is_empty());
    assert_eq!(page.bottom, None);
}

#[test]
fn a_body_that_is_not_json_is_an_error() {
    assert!(read_bookmarks("not json").is_err());
}

fn recorded(operation: &str) -> Vec<PathBuf> {
    let Some(folder) = std::env::var_os(FOLDER_VARIABLE).map(PathBuf::from) else {
        return Vec::new();
    };
    let mut responses = fs::read_dir(folder.join(operation))
        .expect("the operation folder is readable")
        .map(|item| item.expect("a folder item").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect::<Vec<_>>();
    responses.sort();
    responses
}

#[test]
#[ignore = "set BASALT_RECORDED to the recorded folder and run with --ignored"]
fn every_recorded_bookmarks_response_yields_readable_posts() {
    let responses = recorded("BookmarkTimeline");
    let mut posts = 0;
    for path in &responses {
        let response = path.display().to_string();
        let body = fs::read_to_string(path).expect("the response is readable");
        let page = read_bookmarks(&body).expect("the response parses");
        assert!(page.bottom.is_some(), "no bottom cursor in {response}");
        for entry in &page.entries {
            let entry = post_entry(entry);
            assert!(
                !entry.post.author.handle.is_empty(),
                "a post without an author in {response}"
            );
        }
        posts += page.entries.len();
    }
    println!("responses: {}, posts: {posts}", responses.len());
}
