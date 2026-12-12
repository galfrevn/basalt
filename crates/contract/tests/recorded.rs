use std::fs;

mod support;
use std::path::PathBuf;
use support::post_entry;

use basalt_contract::Contract;
use basalt_model::{Fragment, Post, Site};

const FOLDER_VARIABLE: &str = "BASALT_RECORDED";

#[derive(Debug, Default)]
struct Totals {
    responses: usize,
    entries: usize,
    promoted: usize,
    reposts: usize,
    quotes: usize,
    media: usize,
    previews: usize,
    portraits: usize,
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

#[test]
#[ignore = "set BASALT_RECORDED to a folder of recorded responses and run with --ignored"]
fn every_recorded_response_yields_readable_entries() {
    let Some(folder) = std::env::var_os(FOLDER_VARIABLE).map(PathBuf::from) else {
        return;
    };
    let mut responses = fs::read_dir(&folder)
        .expect("the recorded folder is readable")
        .map(|item| item.expect("a folder item").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect::<Vec<_>>();
    responses.sort();
    assert!(!responses.is_empty(), "no recorded responses in the folder");

    let contract = Contract;
    let mut totals = Totals::default();
    for path in &responses {
        let response = path.display().to_string();
        let body = fs::read_to_string(path).expect("the response is readable");
        let address = fs::read_to_string(path.with_extension("address"))
            .expect("the response has its address");
        let page = contract
            .read(address.trim(), &body)
            .expect("the response parses")
            .expect("the response is a timeline page")
            .page;
        totals.portraits += contract.portraits(&body).len();
        assert!(!page.entries.is_empty(), "no entries in {response}");
        assert!(page.bottom.is_some(), "no bottom cursor in {response}");
        for entry in &page.entries {
            let entry = post_entry(entry);
            assert_readable(&entry.post, &response);
            if let Some(quote) = &entry.post.quote {
                assert_readable(quote, &response);
            }
            totals.entries += 1;
            totals.promoted += usize::from(entry.is_promoted);
            totals.reposts += usize::from(entry.reposted_by.is_some());
            totals.quotes += usize::from(entry.post.quote.is_some());
            totals.media += entry.post.media.len();
            totals.previews += usize::from(entry.post.preview.is_some());
        }
        totals.responses += 1;
    }
    println!("{totals:?}");
}
