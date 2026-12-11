use basalt_contract::Contract;
use basalt_model::{Fragment, Location, Media, Photo, Site};
use std::fs;

fn load_fixture(name: &str) -> String {
    let crate_dir = env!("CARGO_MANIFEST_DIR");
    let workspace_root = std::path::Path::new(crate_dir)
        .parent()
        .unwrap()
        .parent()
        .unwrap();
    let path = workspace_root
        .join("fixtures/timeline")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("fixture not found")
}

fn find_text_containing<'a>(fragments: &'a [Fragment], substring: &str) -> Option<&'a Fragment> {
    fragments
        .iter()
        .find(|f| matches!(f, Fragment::Text { text } if text.contains(substring)))
}

#[test]
fn a_plain_post_keeps_its_link_mention_and_tag_in_order() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let entry = &page.entries[0];
    assert_eq!(entry.identifier.0, "tweet-plain-1");
    assert_eq!(entry.post.author.handle, "alexrivera");
    assert_eq!(entry.post.author.name, "Alex Rivera");
    assert!(entry.post.author.is_verified);
    assert_eq!(
        entry.post.author.avatar.as_deref(),
        Some("https://pbs.twimg.com/profile_images/111111/alex_bigger.jpg")
    );

    assert!(find_text_containing(&entry.post.text, "Check out").is_some());

    let has_link = entry
        .post
        .text
        .iter()
        .any(|f| matches!(f, Fragment::Link { label, .. } if label == "example.com/article"));
    assert!(has_link, "should have the link fragment");

    let has_mention = entry
        .post
        .text
        .iter()
        .any(|f| matches!(f, Fragment::Mention { handle, .. } if handle == "jordan"));
    assert!(has_mention, "should have the mention fragment");

    let has_tag = entry
        .post
        .text
        .iter()
        .any(|f| matches!(f, Fragment::Tag { label, .. } if label == "exciting"));
    assert!(has_tag, "should have the tag fragment");

    let link_index = entry
        .post
        .text
        .iter()
        .position(|f| matches!(f, Fragment::Link { label, .. } if label == "example.com/article"))
        .unwrap();
    let mention_index = entry
        .post
        .text
        .iter()
        .position(|f| matches!(f, Fragment::Mention { handle, .. } if handle == "jordan"))
        .unwrap();
    let tag_index = entry
        .post
        .text
        .iter()
        .position(|f| matches!(f, Fragment::Tag { label, .. } if label == "exciting"))
        .unwrap();
    assert!(link_index < mention_index);
    assert!(mention_index < tag_index);

    assert_eq!(entry.post.counts.replies, 5);
    assert_eq!(entry.post.counts.reposts, 10);
    assert_eq!(entry.post.counts.quotes, 2);
    assert_eq!(entry.post.counts.likes, 42);
    assert_eq!(entry.post.counts.bookmarks, 3);
    assert_eq!(entry.post.counts.views, Some(156));
    assert_eq!(entry.post.created_at, "2018-10-10T20:19:24Z");
    assert_eq!(
        entry.post.permalink,
        "https://x.com/alexrivera/status/1000000000000000001"
    );
    assert!(!entry.is_promoted);
}

#[test]
fn photos_and_videos_become_media() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let photos_entry = &page.entries[1];
    assert_eq!(photos_entry.post.media.len(), 2);
    assert!(matches!(
        photos_entry.post.media[0],
        Media::Photo(Photo {
            source: ref s,
            width: 1920,
            height: 1080,
            ref description,
        }) if s == "https://pbs.twimg.com/media/photo1.jpg" && description.as_deref() == Some("A mountain view")
    ));
    assert!(matches!(
        photos_entry.post.media[1],
        Media::Photo(Photo {
            source: ref s,
            width: 1600,
            height: 900,
            ref description,
        }) if s == "https://pbs.twimg.com/media/photo2.jpg" && description.as_deref() == Some("Sunset over water")
    ));

    let video_entry = &page.entries[2];
    assert_eq!(video_entry.post.media.len(), 1);
    match &video_entry.post.media[0] {
        Media::Video(video) => {
            assert_eq!(video.source, "https://video.twimg.com/vid-1080.mp4");
            assert_eq!(video.poster, "https://pbs.twimg.com/media/video-poster.jpg");
            assert_eq!(video.width, 1280);
            assert_eq!(video.height, 720);
            assert!(!video.is_looping);
        }
        _ => panic!("expected video media"),
    }
}

#[test]
fn a_repost_shows_the_original_post_and_who_reposted_it() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let entry = &page.entries[3];
    assert_eq!(entry.identifier.0, "tweet-repost-1");
    assert_eq!(entry.post.author.handle, "originalauthor");
    assert_eq!(entry.post.identifier.0, "1000000000000000005");
    assert_eq!(entry.post.counts.reposts, 50);
    let reposted_by = entry.reposted_by.as_ref().unwrap();
    assert_eq!(reposted_by.handle, "taylorkim");
    assert_eq!(reposted_by.name, "Taylor Kim");
}

#[test]
fn a_quote_is_attached_to_its_post() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let entry = &page.entries[4];
    assert_eq!(entry.identifier.0, "tweet-quote-1");
    assert_eq!(entry.post.author.handle, "quoteposter");

    let quote = entry.post.quote.as_ref().unwrap();
    assert_eq!(quote.author.handle, "quotedauthor");
    assert_eq!(quote.identifier.0, "1000000000000000007");
    assert_eq!(
        quote.text[0],
        Fragment::Text {
            text: "Something worth quoting".to_string()
        }
    );
    assert!(quote.quote.is_none());
}

#[test]
fn a_promoted_entry_is_marked_promoted() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let entry = &page.entries[5];
    assert_eq!(entry.identifier.0, "promoted-tweet-1");
    assert!(entry.is_promoted);
}

#[test]
fn a_conversation_module_becomes_one_entry_per_post() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let conv1 = page
        .entries
        .iter()
        .find(|e| e.identifier.0 == "conv-item-1")
        .unwrap();
    assert_eq!(conv1.post.author.handle, "convhost");

    let conv2 = page
        .entries
        .iter()
        .find(|e| e.identifier.0 == "conv-item-2")
        .unwrap();
    assert_eq!(conv2.post.author.handle, "replyperson");
}

#[test]
fn a_long_post_uses_its_full_text() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let entry = page
        .entries
        .iter()
        .find(|e| e.identifier.0 == "tweet-note-1")
        .unwrap();
    assert!(
        entry
            .post
            .text
            .iter()
            .any(|frag| matches!(frag, Fragment::Text { text } if text.contains("very long post")))
    );
    assert!(entry.post.text.iter().any(
        |frag| matches!(frag, Fragment::Link { label, .. } if label == "long.example.com/page")
    ));
    assert!(entry.post.text.iter().any(|frag| matches!(
        frag,
        Fragment::Mention { handle, .. } if handle == "someone"
    )));
}

#[test]
fn cursors_are_read() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    assert_eq!(page.top.as_ref().unwrap().0, "HC:top-cursor-value");
    assert_eq!(page.bottom.as_ref().unwrap().0, "HC:bottom-cursor-value");
}

#[test]
fn the_requested_cursor_comes_from_the_address() {
    let contract = Contract;
    let body = load_fixture("more");
    let address = "https://x.com/i/api/graphql/abc/HomeLatestTimeline?variables=%7B%22cursor%22%3A%22HC%3Abottom-cursor-value%22%7D";
    let page = contract.read(address, &body).unwrap().unwrap();

    assert_eq!(page.requested.as_ref().unwrap().0, "HC:bottom-cursor-value");
    assert!(!page.entries.is_empty());
}

#[test]
fn other_operations_are_ignored() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/SomeOtherOperation";
    let result = contract.read(address, &body).unwrap();

    assert!(result.is_none());
}

#[test]
fn a_broken_entry_is_skipped_and_the_rest_survive() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let has_tombstone = page
        .entries
        .iter()
        .any(|e| e.identifier.0 == "tombstone-skip-this");
    assert!(!has_tombstone, "tombstone entry should be skipped");

    assert!(
        page.entries
            .iter()
            .any(|e| e.identifier.0 == "tweet-plain-1")
    );
    assert!(
        page.entries
            .iter()
            .any(|e| e.identifier.0 == "tweet-note-1")
    );
}

#[test]
fn addresses_are_located() {
    let contract = Contract;

    assert_eq!(contract.locate("https://x.com/home"), Location::Timeline);
    assert_eq!(
        contract.locate("https://x.com/i/flow/login"),
        Location::SignIn
    );
    assert_eq!(
        contract.locate("https://twitter.com/login"),
        Location::SignIn
    );
    assert_eq!(
        contract.locate("https://x.com/i/flow/signup"),
        Location::SignIn
    );
    assert_eq!(
        contract.locate("https://x.com/some_page"),
        Location::Elsewhere
    );
    assert_eq!(
        contract.locate("https://other.com/home"),
        Location::Elsewhere
    );
    assert_eq!(
        contract.locate("https://x.com/i/api/graphql/abc/HomeTimeline?variables=..."),
        Location::Elsewhere
    );
}

#[test]
fn dates_become_rfc_3339() {
    let contract = Contract;
    let body = load_fixture("home");
    let address = "https://x.com/i/api/graphql/abc/HomeTimeline";
    let page = contract.read(address, &body).unwrap().unwrap();

    let entry = &page.entries[0];
    assert_eq!(entry.post.created_at, "2018-10-10T20:19:24Z");

    let video_entry = &page.entries[2];
    assert_eq!(video_entry.post.created_at, "2021-03-20T10:00:00Z");
}
