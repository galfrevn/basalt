use std::fs;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use basalt_model::{Author, AuthorIdentifier, Fragment, Post, Surface, Visit};

use super::{CAPACITY, History, TEXT_LIMIT};
use crate::feed::tests::make_post;

fn at(seconds: u64) -> SystemTime {
    UNIX_EPOCH + Duration::from_secs(seconds)
}

fn search(query: &str) -> Visit {
    Visit::Search {
        query: query.to_string(),
    }
}

fn post(identifier: &str, text: &str) -> Visit {
    let mut post = make_post(identifier);
    post.text = vec![Fragment::Text {
        text: text.to_string(),
    }];
    Visit::Post { post }
}

fn article(identifier: &str) -> Visit {
    Visit::Article {
        post: make_post(identifier),
        parts: 4,
    }
}

fn profile(handle: &str, name: &str) -> Visit {
    Visit::Profile {
        author: Author {
            identifier: AuthorIdentifier(handle.to_string()),
            name: name.to_string(),
            handle: handle.to_string(),
            avatar: None,
            is_verified: false,
            joined_at: None,
        },
    }
}

fn identifiers(history: &History) -> Vec<&str> {
    history
        .visits()
        .iter()
        .map(|entry| entry.identifier.0.as_str())
        .collect()
}

fn found(history: &History, query: &str) -> Vec<String> {
    history
        .search(query)
        .map(|entry| entry.identifier.0.clone())
        .collect()
}

fn saved(history: &mut History) {
    let unsaved = history.unsaved().expect("the history has changes");
    unsaved.write().expect("the history is written");
    history.saved(unsaved.revision);
}

#[test]
fn the_history_keeps_only_the_newest_visits_up_to_its_capacity() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    for index in 0..=CAPACITY {
        history.record(search(&format!("query {index}")), at(index as u64));
    }
    assert_eq!(history.visits().len(), CAPACITY);
    assert_eq!(
        identifiers(&history).first(),
        Some(&format!("visit-search-query {CAPACITY}").as_str())
    );
    assert_eq!(identifiers(&history).last(), Some(&"visit-search-query 1"));
}

#[test]
fn reopening_a_visit_moves_it_to_the_top_without_a_duplicate() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.record(post("1", "first"), at(1));
    history.record(profile("Reader", "Reader"), at(2));
    history.record(search("rust"), at(3));
    history.record(post("1", "first"), at(4));
    history.record(profile("reader", "Reader"), at(5));
    history.record(search("  RUST"), at(6));
    assert_eq!(
        identifiers(&history),
        ["visit-search-rust", "visit-profile-reader", "visit-post-1"]
    );
    assert_eq!(history.visits()[2].visited_at, "1970-01-01T00:00:04Z");
}

#[test]
fn each_visit_reopens_the_surface_it_came_from() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.record(post("7", "text"), at(1));
    history.record(profile("Reader", "Reader"), at(2));
    history.record(search("rust"), at(3));
    let surfaces = history
        .visits()
        .iter()
        .map(|entry| entry.surface.clone())
        .collect::<Vec<_>>();
    assert_eq!(
        surfaces,
        [
            Surface::Search {
                query: "rust".into(),
                tab: basalt_model::SearchTab::Top,
            },
            Surface::Profile {
                handle: "reader".into(),
                tab: basalt_model::ProfileTab::Posts,
            },
            Surface::Post {
                identifier: basalt_model::PostIdentifier("7".into()),
            },
        ]
    );
}

#[test]
fn an_opened_post_stays_an_article_once_it_was_read_as_one() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.record(post("1", "first"), at(1));
    history.record(article("1"), at(2));
    history.record(search("rust"), at(3));
    history.record(post("1", "first"), at(4));
    assert_eq!(identifiers(&history), ["visit-post-1", "visit-search-rust"]);
    assert!(matches!(
        history.visits()[0].visit,
        Visit::Article { parts: 4, .. }
    ));
}

#[test]
fn clearing_forgets_every_visit_on_disk_too() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.record(post("1", "first"), at(1));
    saved(&mut history);
    history.clear();
    assert!(history.visits().is_empty());
    saved(&mut history);
    let mut reopened = History::open(folder.path());
    reopened.load();
    assert!(reopened.visits().is_empty());
}

#[test]
fn visits_survive_reopening_the_folder() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.record(post("1", "first"), at(1));
    history.record(article("2"), at(2));
    history.record(profile("reader", "Reader"), at(3));
    history.record(search("rust"), at(4));
    assert!(history.is_unsaved());
    saved(&mut history);
    assert!(!history.is_unsaved());
    let mut reopened = History::open(folder.path());
    reopened.load();
    assert_eq!(reopened.visits(), history.visits());
    assert!(!reopened.is_unsaved());
}

#[test]
fn a_change_after_the_write_began_stays_unsaved() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.record(post("1", "first"), at(1));
    let unsaved = history.unsaved().unwrap();
    history.record(post("2", "second"), at(2));
    unsaved.write().unwrap();
    history.saved(unsaved.revision);
    assert!(history.is_unsaved());
}

#[test]
fn a_corrupt_file_starts_an_empty_history_that_replaces_it() {
    let folder = tempfile::tempdir().unwrap();
    fs::write(folder.path().join("history.json"), "{ not json").unwrap();
    let mut history = History::open(folder.path());
    history.load();
    assert!(history.visits().is_empty());
    history.record(search("rust"), at(1));
    saved(&mut history);
    let mut reopened = History::open(folder.path());
    reopened.load();
    assert_eq!(identifiers(&reopened), ["visit-search-rust"]);
}

#[test]
fn a_file_from_another_version_is_ignored() {
    let folder = tempfile::tempdir().unwrap();
    fs::write(
        folder.path().join("history.json"),
        r#"{"version":2,"visits":[]}"#,
    )
    .unwrap();
    let mut history = History::open(folder.path());
    history.record(search("rust"), at(1));
    saved(&mut history);
    let content = fs::read_to_string(folder.path().join("history.json")).unwrap();
    assert!(content.starts_with(r#"{"version":1,"#));
}

#[test]
fn nothing_is_written_until_a_visit_is_recorded() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.load();
    assert!(history.unsaved().is_none());
    assert!(!folder.path().join("history.json").exists());
}

#[test]
fn long_post_text_and_nested_quotes_are_capped_before_they_are_stored() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    let mut nested = make_post("3");
    nested.text = vec![Fragment::Text {
        text: "nested".into(),
    }];
    let mut quote = make_post("2");
    quote.quote = Some(Box::new(nested));
    let mut long: Post = make_post("1");
    long.text = vec![
        Fragment::Text {
            text: "a".repeat(TEXT_LIMIT - 2),
        },
        Fragment::Mention {
            handle: "reader".into(),
            target: String::new(),
        },
        Fragment::Text {
            text: "tail".into(),
        },
    ];
    long.quote = Some(Box::new(quote));
    history.record(Visit::Post { post: long }, at(1));
    let Visit::Post { post } = &history.visits()[0].visit else {
        panic!("expected a post visit");
    };
    assert_eq!(post.text.len(), 1);
    assert!(
        post.quote
            .as_deref()
            .is_some_and(|quote| quote.quote.is_none())
    );
    let mut text = post.clone();
    text.text.push(Fragment::Text {
        text: "b".repeat(TEXT_LIMIT * 2),
    });
    history.record(Visit::Post { post: text }, at(2));
    let Visit::Post { post } = &history.visits()[0].visit else {
        panic!("expected a post visit");
    };
    let Some(Fragment::Text { text }) = post.text.last() else {
        panic!("expected the shortened text");
    };
    assert_eq!(text.chars().count(), 3);
    assert!(text.ends_with('…'));
}

#[test]
fn searching_matches_every_word_in_text_names_and_queries_ignoring_case() {
    let folder = tempfile::tempdir().unwrap();
    let mut history = History::open(folder.path());
    history.record(post("1", "Fast compilers are a joy"), at(1));
    history.record(profile("ferris", "Ferris Crab"), at(2));
    history.record(search("Rust editions"), at(3));
    assert_eq!(found(&history, "").len(), 3);
    assert_eq!(found(&history, "COMPILERS joy"), ["visit-post-1"]);
    assert_eq!(found(&history, "crab"), ["visit-profile-ferris"]);
    assert_eq!(found(&history, "rust"), ["visit-search-rust editions"]);
    assert!(found(&history, "joy crab").is_empty());
}
