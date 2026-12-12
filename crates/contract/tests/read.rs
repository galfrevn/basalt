use std::fs;
use std::path::Path;

use basalt_contract::Contract;
use basalt_model::{
    Cursor, Entry, Fragment, Header, HomeTab, Line, Location, Media, NotificationsTab, Page, Photo,
    PostEntry, PostIdentifier, ProfileTab, SearchTab, Site, Surface, Video,
};

mod support;
use support::post_entry;

const FIRST_ADDRESS: &str = "https://api.x.com/graphql/hash/HomeTimeline";
const CURSOR_ADDRESS: &str = "https://api.x.com/graphql/hash/HomeTimeline?variables=%7B%22count%22%3A20%2C%22cursor%22%3A%22DAABCgABGlKjBottom0001%22%7D";
const BOOKMARKS_ADDRESS: &str = "https://api.x.com/graphql/hash/BookmarkTimeline";
const BOOKMARKS_CURSOR_ADDRESS: &str = "https://api.x.com/graphql/hash/BookmarkTimeline?variables=%7B%22cursor%22%3A%22HBbBottomBookmarks0001%22%7D";
const LISTS_ADDRESS: &str = "https://api.x.com/graphql/hash/listsManagementQuery";
const LIST_HEADER_ADDRESS: &str = "https://api.x.com/graphql/hash/ListByIdQuery";
const LIST_TIMELINE_ADDRESS: &str = "https://api.x.com/graphql/hash/ListTimeline?variables=%7B%22listId%22%3A%221960000000000000004%22%7D";
const DETAIL_ADDRESS: &str = "https://api.x.com/graphql/hash/TweetDetail?variables=%7B%22focalTweetId%22%3A%221910000000000000002%22%2C%22withFocalTweet%22%3Atrue%7D";
const DETAIL_MORE_ADDRESS: &str = "https://api.x.com/graphql/hash/TweetDetail?variables=%7B%22focalTweetId%22%3A%221910000000000000002%22%2C%22cursor%22%3A%22DAACBottom0001%22%2C%22withFocalTweet%22%3Afalse%7D";
const SINGLE_ADDRESS: &str = "https://api.x.com/graphql/hash/TweetResultByRestId?variables=%7B%22tweetId%22%3A%221910000000000000002%22%7D";
const NOTIFICATIONS_ADDRESS: &str = "https://api.x.com/graphql/hash/NotificationsTimeline";
const MENTIONS_ADDRESS: &str = "https://api.x.com/graphql/hash/NotificationsTimeline?variables=%7B%22timelineType%22%3A%22Mentions%22%7D";

fn fixture(name: &str) -> String {
    fixture_in("timeline", name)
}

fn fixture_in(folder: &str, name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures")
        .join(folder)
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn search_fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/search")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn explore_fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/explore")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn search_address(product: &str) -> String {
    search_address_with(product, None)
}

fn search_address_with(product: &str, cursor: Option<&str>) -> String {
    let cursor = cursor
        .map(|value| format!(r#","cursor":"{value}""#))
        .unwrap_or_default();
    let variables = format!(r#"{{"product":"{product}","rawQuery":"calm"{cursor}}}"#);
    let encoded: String = url::form_urlencoded::byte_serialize(variables.as_bytes()).collect();
    format!("https://api.x.com/graphql/hash/SearchByRawQuery?variables={encoded}")
}

fn profile_fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/profile")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn conversation_fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/conversation")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn post_surface(identifier: &str) -> Surface {
    Surface::Post {
        identifier: PostIdentifier(String::from(identifier)),
    }
}

fn notification_fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/notifications")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn read(address: &str, name: &str) -> Page {
    Contract
        .read(address, &fixture(name))
        .expect("the page parses")
        .expect("the page is a timeline page")
        .page
}

fn first_page() -> Page {
    read(FIRST_ADDRESS, "home")
}

fn entry<'a>(page: &'a Page, identifier: &str) -> &'a PostEntry {
    post_entry(
        page.entries
            .iter()
            .find(|entry| entry.identifier().0 == identifier)
            .unwrap_or_else(|| panic!("the entry {identifier} is on the page")),
    )
}

fn plain(text: &str) -> Fragment {
    Fragment::Text {
        text: String::from(text),
    }
}

fn photo(entry: &PostEntry, position: usize) -> &Photo {
    match &entry.post.media[position] {
        Media::Photo(photo) => photo,
        Media::Video(_) => panic!("expected a photo"),
    }
}

fn video(entry: &PostEntry) -> &Video {
    match &entry.post.media[0] {
        Media::Video(video) => video,
        Media::Photo(_) => panic!("expected a video"),
    }
}

#[test]
fn the_first_page_keeps_every_post_in_order_and_skips_the_rest() {
    let identifiers: Vec<String> = first_page()
        .entries
        .into_iter()
        .map(|entry| entry.identifier().0.clone())
        .collect();
    assert_eq!(
        identifiers,
        vec![
            "tweet-1900000000000000001",
            "promoted-tweet-1900000000000000002-0a1b2c3d4e5f6a7b",
            "tweet-1900000000000000003",
            "tweet-1900000000000000004",
            "home-conversation-1900000000000000005-tweet-1900000000000000051",
            "home-conversation-1900000000000000005-tweet-1900000000000000052",
            "tweet-1900000000000000006",
            "tweet-1900000000000000007",
            "tweet-1900000000000000008",
            "tweet-1900000000000000009",
            "tweet-1900000000000000010",
            "tweet-1900000000000000011",
        ]
    );
}

#[test]
fn a_plain_post_keeps_its_link_mention_and_tag_in_order() {
    let page = first_page();
    let post = &entry(&page, "tweet-1900000000000000001").post;
    assert_eq!(
        post.text,
        vec![
            plain("Reading the field notes from "),
            Fragment::Mention {
                handle: String::from("marlowe"),
                target: String::from("https://x.com/marlowe"),
            },
            plain(" today, worth it "),
            Fragment::Link {
                label: String::from("example.com/field-notes/wi…"),
                target: String::from("https://example.com/field-notes/winter"),
            },
            plain(" "),
            Fragment::Tag {
                label: String::from("slowweb"),
                target: String::from("https://x.com/hashtag/slowweb"),
            },
        ]
    );
}

#[test]
fn the_author_comes_from_the_user_core_avatar_and_verification() {
    let page = first_page();
    let author = &entry(&page, "tweet-1900000000000000001").post.author;
    assert_eq!(author.identifier.0, "4100000001");
    assert_eq!(author.name, "Ada Quill");
    assert_eq!(author.handle, "adaquill");
    assert!(author.is_verified);
    assert_eq!(
        author.avatar.as_deref(),
        Some("https://media.example.com/profile/adaquill_200x200.jpg")
    );
    let unverified = &entry(&page, "tweet-1900000000000000003").post.author;
    assert!(!unverified.is_verified);
}

#[test]
fn counts_views_date_and_permalink_are_read() {
    let page = first_page();
    let post = &entry(&page, "tweet-1900000000000000001").post;
    assert_eq!(post.counts.replies, 5);
    assert_eq!(post.counts.reposts, 10);
    assert_eq!(post.counts.quotes, 2);
    assert_eq!(post.counts.likes, 42);
    assert_eq!(post.counts.bookmarks, 3);
    assert_eq!(post.counts.views, Some(1567));
    assert_eq!(post.created_at, "2025-12-10T20:53:20Z");
    assert_eq!(
        post.permalink,
        "https://x.com/adaquill/status/1900000000000000001"
    );
}

#[test]
fn a_photo_keeps_its_size_and_alt_text_and_its_address_leaves_the_text() {
    let page = first_page();
    let entry = entry(&page, "tweet-1900000000000000003");
    assert_eq!(
        entry.post.text,
        vec![plain("Morning light over the harbor")]
    );
    assert_eq!(entry.post.media.len(), 1);
    assert_eq!(
        photo(entry, 0),
        &Photo {
            source: String::from("https://media.example.com/media/harbor.jpg?name=large"),
            original: String::from("https://media.example.com/media/harbor.jpg?name=orig"),
            width: 2048,
            height: 1365,
            description: Some(String::from("Fishing boats at dawn")),
        }
    );
}

#[test]
fn four_photos_are_kept_in_order_and_a_media_only_post_has_no_text() {
    let page = first_page();
    let entry = entry(&page, "tweet-1900000000000000004");
    assert!(entry.post.text.is_empty());
    let sources: Vec<&str> = (0..4)
        .map(|position| photo(entry, position).source.as_str())
        .collect();
    assert_eq!(
        sources,
        vec![
            "https://media.example.com/media/garden-one.jpg?name=medium",
            "https://media.example.com/media/garden-two.jpg?name=medium",
            "https://media.example.com/media/garden-three.jpg?name=medium",
            "https://media.example.com/media/garden-four.jpg?name=medium",
        ]
    );
    assert_eq!(photo(entry, 0).description, None);
    assert_eq!(
        photo(entry, 3).description.as_deref(),
        Some("Seedlings in a tray")
    );
}

#[test]
fn a_video_plays_its_best_mp4_variant_with_its_poster() {
    let page = first_page();
    let entry = entry(&page, "tweet-1900000000000000006");
    assert_eq!(
        entry.post.text,
        vec![plain("Time lapse of the storm rolling in")]
    );
    assert_eq!(
        video(entry),
        &Video {
            source: String::from("https://video.example.com/storm/1280x720.mp4"),
            poster: String::from("https://media.example.com/thumb/storm.jpg?name=large"),
            width: 1280,
            height: 720,
            is_looping: false,
        }
    );
    assert_eq!(entry.post.created_at, "2025-12-10T09:46:40Z");
}

#[test]
fn a_gif_becomes_a_looping_video() {
    let page = first_page();
    let entry = entry(&page, "tweet-1900000000000000007");
    assert_eq!(
        video(entry),
        &Video {
            source: String::from("https://video.example.com/celebration.mp4"),
            poster: String::from("https://media.example.com/thumb/celebration.jpg?name=large"),
            width: 498,
            height: 280,
            is_looping: true,
        }
    );
}

#[test]
fn a_repost_shows_the_original_post_and_who_reposted_it() {
    let page = first_page();
    let entry = entry(&page, "tweet-1900000000000000008");
    assert_eq!(entry.post.identifier.0, "1900000000000000080");
    assert_eq!(entry.post.author.handle, "wren_okafor");
    assert_eq!(entry.post.counts.reposts, 50);
    assert_eq!(
        entry.post.permalink,
        "https://x.com/wren_okafor/status/1900000000000000080"
    );
    assert_eq!(
        entry.post.text[0],
        plain("A short guide to quiet software ")
    );
    let reposted_by = entry.reposted_by.as_ref().expect("a reposter");
    assert_eq!(reposted_by.handle, "tobias_reed");
    assert_eq!(reposted_by.name, "Tobias Reed");
}

#[test]
fn a_quote_with_media_is_attached_and_its_address_leaves_the_text() {
    let page = first_page();
    let entry = entry(&page, "tweet-1900000000000000009");
    assert_eq!(entry.post.text, vec![plain("This is exactly the point")]);
    let quote = entry.post.quote.as_ref().expect("a quote");
    assert_eq!(quote.identifier.0, "1900000000000000090");
    assert_eq!(quote.author.handle, "solambry");
    assert_eq!(quote.text, vec![plain("Our first loaf from the new oven")]);
    assert_eq!(quote.counts.bookmarks, 0);
    assert_eq!(quote.counts.likes, 88);
    assert!(matches!(
        &quote.media[..],
        [Media::Photo(Photo { source, .. })] if source == "https://media.example.com/media/loaf.jpg?name=large"
    ));
    assert!(quote.quote.is_none());
}

#[test]
fn a_long_post_uses_its_full_text_and_entities() {
    let page = first_page();
    let text = &entry(&page, "tweet-1900000000000000010").post.text;
    assert_eq!(
        text.first(),
        Some(&plain(
            "Some thoughts on a very long post about writing software slowly. 🌊 First, "
        ))
    );
    assert_eq!(
        text[1],
        Fragment::Mention {
            handle: String::from("orenvale"),
            target: String::from("https://x.com/orenvale"),
        }
    );
    assert!(text.contains(&Fragment::Link {
        label: String::from("example.com/habits"),
        target: String::from("https://example.com/habits"),
    }));
    assert_eq!(
        text.last(),
        Some(&Fragment::Tag {
            label: String::from("craft"),
            target: String::from("https://x.com/hashtag/craft"),
        })
    );
}

#[test]
fn a_promoted_entry_is_marked_promoted() {
    let page = first_page();
    let promoted = entry(&page, "promoted-tweet-1900000000000000002-0a1b2c3d4e5f6a7b");
    assert!(promoted.is_promoted);
    assert_eq!(promoted.post.author.handle, "lumenkettles");
    assert!(!entry(&page, "tweet-1900000000000000001").is_promoted);
}

#[test]
fn a_conversation_module_becomes_one_entry_per_post_without_the_reply_prefix() {
    let page = first_page();
    let first = entry(
        &page,
        "home-conversation-1900000000000000005-tweet-1900000000000000051",
    );
    assert_eq!(first.post.author.handle, "ines_rowe");
    let reply = entry(
        &page,
        "home-conversation-1900000000000000005-tweet-1900000000000000052",
    );
    assert_eq!(reply.post.author.handle, "marlowe");
    assert_eq!(reply.post.text, vec![plain("every day, the pocket kind")]);
}

#[test]
fn a_post_with_limited_visibility_is_read_from_its_inner_post() {
    let page = first_page();
    let post = &entry(&page, "tweet-1900000000000000011").post;
    assert_eq!(post.identifier.0, "1900000000000000011");
    assert_eq!(post.author.handle, "orenvale");
}

#[test]
fn unknown_kinds_unavailable_posts_and_broken_entries_are_skipped() {
    let page = first_page();
    let skipped = [
        "tweet-1900000000000000012",
        "who-to-follow-1900000000000000013",
        "who-to-follow-1900000000000000013-user-4100000007",
        "messageprompt-1900000000000000014",
        "tweet-1900000000000000015",
    ];
    assert!(
        page.entries
            .iter()
            .all(|entry| !skipped.contains(&entry.identifier().0.as_str()))
    );
}

#[test]
fn the_top_and_bottom_cursors_are_read() {
    let page = first_page();
    assert_eq!(page.top.expect("a top cursor").0, "DAABCgABGlKjTop0001");
    assert_eq!(
        page.bottom.expect("a bottom cursor").0,
        "DAABCgABGlKjBottom0001"
    );
    assert_eq!(page.requested, None);
}

#[test]
fn a_cursor_page_carries_its_requested_cursor_and_new_cursors() {
    let page = read(CURSOR_ADDRESS, "more");
    assert_eq!(
        page.requested.expect("a requested cursor").0,
        "DAABCgABGlKjBottom0001"
    );
    assert_eq!(page.top.expect("a top cursor").0, "DAABCgABGlKjTop0002");
    assert_eq!(
        page.bottom.expect("a bottom cursor").0,
        "DAABCgABGlKjBottom0002"
    );
    assert_eq!(page.entries.len(), 2);
    assert!(post_entry(&page.entries[1]).is_promoted);
    assert_eq!(
        post_entry(&page.entries[0]).post.created_at,
        "2025-12-06T05:46:40Z"
    );
}

#[test]
fn entities_after_an_astral_character_count_characters() {
    let page = read(CURSOR_ADDRESS, "more");
    assert_eq!(
        post_entry(&page.entries[0]).post.text,
        vec![
            plain("Café notes 🌊 for "),
            Fragment::Mention {
                handle: String::from("ines_rowe"),
                target: String::from("https://x.com/ines_rowe"),
            },
            plain(" "),
            Fragment::Link {
                label: String::from("example.com/cafe"),
                target: String::from("https://example.com/cafe"),
            },
            plain(" "),
            Fragment::Tag {
                label: String::from("slowweb"),
                target: String::from("https://x.com/hashtag/slowweb"),
            },
        ]
    );
}

#[test]
fn other_operations_are_ignored() {
    let result = Contract
        .read(
            "https://api.x.com/graphql/hash/HomeTimelineSettings",
            &fixture("home"),
        )
        .expect("an ignored operation is not an error");
    assert!(result.is_none());
}

#[test]
fn a_body_that_is_not_json_is_an_error() {
    assert!(Contract.read(FIRST_ADDRESS, "not json").is_err());
}

#[test]
fn addresses_are_located() {
    assert_eq!(Contract.locate("https://x.com/home"), Location::Timeline);
    assert_eq!(
        Contract.locate("https://x.com/i/flow/login"),
        Location::SignIn
    );
    assert_eq!(
        Contract.locate("https://twitter.com/login"),
        Location::SignIn
    );
    assert_eq!(
        Contract.locate("https://x.com/some_page"),
        Location::Reading
    );
    assert_eq!(
        Contract.locate("https://other.com/home"),
        Location::Elsewhere
    );
    assert_eq!(Contract.locate(FIRST_ADDRESS), Location::Elsewhere);
}

#[test]
fn each_home_operation_maps_to_its_tab() {
    let cases = [
        ("HomeTimeline", HomeTab::ForYou),
        ("HomeLatestTimeline", HomeTab::Following),
        ("HomeLatestTimelineQuery", HomeTab::Following),
    ];
    for (operation, tab) in cases {
        let capture = Contract
            .read(
                &format!("https://api.x.com/graphql/hash/{operation}"),
                &fixture("home"),
            )
            .expect("the page parses")
            .expect("the operation is read");
        assert_eq!(capture.surface, Surface::Home { tab }, "{operation}");
        assert!(!capture.page.entries.is_empty());
    }
}

fn post<'a>(page: &'a Page, identifier: &str) -> &'a PostEntry {
    page.entries
        .iter()
        .map(post_entry)
        .find(|entry| entry.post.identifier.0 == identifier)
        .unwrap_or_else(|| panic!("the post {identifier} is on the page"))
}

#[test]
fn a_post_detail_maps_to_the_post_surface_in_reading_order() {
    let capture = Contract
        .read(DETAIL_ADDRESS, &conversation_fixture("detail"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(capture.surface, post_surface("1910000000000000002"));
    let identifiers: Vec<&str> = capture
        .page
        .entries
        .iter()
        .map(|entry| post_entry(entry).post.identifier.0.as_str())
        .collect();
    assert_eq!(
        identifiers,
        vec![
            "1910000000000000001",
            "1910000000000000002",
            "1910000000000000010",
            "1910000000000000011",
            "1910000000000000020",
            "1910000000000000030",
        ]
    );
    assert_eq!(capture.page.requested, None);
    assert_eq!(
        capture.page.bottom.expect("a bottom cursor").0,
        "DAACBottom0001"
    );
}

#[test]
fn an_unavailable_requested_post_does_not_mark_an_ancestor_as_focal() {
    let address = "https://api.x.com/graphql/hash/TweetDetail?variables=%7B%22focalTweetId%22%3A%22missing%22%7D";
    let capture = Contract
        .read(address, &conversation_fixture("detail"))
        .unwrap()
        .unwrap();
    assert_eq!(capture.page.focal_position, Some(2));
    assert!(capture.page.entries.iter().all(|entry| {
        !post_entry(entry)
            .line
            .as_ref()
            .is_some_and(|line| line.is_focal)
    }));
}

#[test]
fn the_requested_post_is_focal_even_when_another_top_level_post_follows() {
    let address = "https://api.x.com/graphql/hash/TweetDetail?variables=%7B%22focalTweetId%22%3A%221910000000000000001%22%7D";
    let capture = Contract
        .read(address, &conversation_fixture("detail"))
        .unwrap()
        .unwrap();
    assert!(
        post(&capture.page, "1910000000000000001")
            .line
            .as_ref()
            .unwrap()
            .is_focal
    );
    assert!(
        !post(&capture.page, "1910000000000000002")
            .line
            .as_ref()
            .unwrap()
            .is_focal
    );
}

#[test]
fn a_thread_cursor_is_the_bottom_cursor_when_the_page_has_none() {
    let capture = Contract
        .read(DETAIL_ADDRESS, &conversation_fixture("module"))
        .unwrap()
        .unwrap();
    assert_eq!(
        capture.page.bottom,
        Some(basalt_model::Cursor("DAACShowMoreThread0002".into()))
    );
}

#[test]
fn ancestors_and_replies_carry_the_line_that_joins_them() {
    let capture = Contract
        .read(DETAIL_ADDRESS, &conversation_fixture("detail"))
        .expect("the page parses")
        .expect("the operation is read");
    let line = |identifier: &str| post(&capture.page, identifier).line.clone();
    assert_eq!(
        line("1910000000000000001"),
        Some(Line {
            has_line_above: false,
            has_line_below: true,
            is_focal: false,
        })
    );
    assert_eq!(
        line("1910000000000000002"),
        Some(Line {
            has_line_above: true,
            has_line_below: false,
            is_focal: true,
        })
    );
    assert_eq!(
        line("1910000000000000010"),
        Some(Line {
            has_line_above: false,
            has_line_below: true,
            is_focal: false,
        })
    );
    assert_eq!(
        line("1910000000000000011"),
        Some(Line {
            has_line_above: true,
            has_line_below: false,
            is_focal: false,
        })
    );
    assert_eq!(line("1910000000000000020"), None);
    assert_eq!(line("1910000000000000030"), None);
}

#[test]
fn a_reply_page_carries_its_requested_cursor_and_the_new_threads() {
    let capture = Contract
        .read(DETAIL_MORE_ADDRESS, &conversation_fixture("more"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(capture.surface, post_surface("1910000000000000002"));
    assert_eq!(
        capture.page.requested.expect("a requested cursor").0,
        "DAACBottom0001"
    );
    assert_eq!(
        capture.page.bottom.expect("a bottom cursor").0,
        "DAACBottom0002"
    );
    let identifiers: Vec<&str> = capture
        .page
        .entries
        .iter()
        .map(|entry| post_entry(entry).post.identifier.0.as_str())
        .collect();
    assert_eq!(
        identifiers,
        vec!["1910000000000000060", "1910000000000000061"]
    );
}

#[test]
fn a_single_post_is_a_quick_first_paint_of_the_focal_post() {
    let capture = Contract
        .read(SINGLE_ADDRESS, &conversation_fixture("post"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(capture.surface, post_surface("1910000000000000002"));
    assert!(capture.page.is_placeholder);
    assert_eq!(capture.page.entries.len(), 1);
    let entry = post_entry(&capture.page.entries[0]);
    assert_eq!(entry.post.identifier.0, "1910000000000000002");
    assert_eq!(
        entry.line,
        Some(Line {
            has_line_above: false,
            has_line_below: false,
            is_focal: true,
        })
    );
    assert_eq!(capture.page.requested, None);
}

#[test]
fn the_notifications_operation_maps_the_timeline_type_to_its_tab() {
    let all = Contract
        .read(NOTIFICATIONS_ADDRESS, &notification_fixture("all"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(
        all.surface,
        Surface::Notifications {
            tab: NotificationsTab::All
        }
    );
    assert!(
        all.page
            .entries
            .iter()
            .any(|entry| matches!(entry, Entry::Notification(_)))
    );
    assert!(
        all.page
            .entries
            .iter()
            .any(|entry| matches!(entry, Entry::Post(_)))
    );
    let mentions = Contract
        .read(MENTIONS_ADDRESS, &notification_fixture("mentions"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(
        mentions.surface,
        Surface::Notifications {
            tab: NotificationsTab::Mentions
        }
    );
}

#[test]
fn an_explicit_all_tab_is_captured_but_an_unknown_tab_is_not() {
    let all = "https://api.x.com/graphql/hash/NotificationsTimeline?variables=%7B%22timelineType%22%3A%22All%22%7D";
    let unknown = "https://api.x.com/graphql/hash/NotificationsTimeline?variables=%7B%22timelineType%22%3A%22Verified%22%7D";
    let body = notification_fixture("all");
    assert_eq!(
        Contract.read(all, &body).unwrap().unwrap().surface,
        Surface::Notifications {
            tab: NotificationsTab::All
        }
    );
    assert!(Contract.read(unknown, &body).unwrap().is_none());
    for value in ["null", "42", "%22all%22"] {
        let address =
            format!("{NOTIFICATIONS_ADDRESS}?variables=%7B%22timelineType%22%3A{value}%7D");
        assert!(Contract.read(&address, &body).unwrap().is_none(), "{value}");
    }
}

#[test]
fn quoted_mentions_are_posts_and_actual_quotes_are_rows_only_on_all() {
    let body = notification_fixture("all");
    let mentions = Contract.read(MENTIONS_ADDRESS, &body).unwrap().unwrap();
    assert!(matches!(
        mentions
            .page
            .entries
            .iter()
            .find(|entry| entry.identifier().0 == "notification-quote0001"),
        Some(Entry::Post(_))
    ));
    let all = Contract
        .read(NOTIFICATIONS_ADDRESS, &body)
        .unwrap()
        .unwrap();
    assert!(matches!(
        all.page
            .entries
            .iter()
            .find(|entry| entry.identifier().0 == "notification-quote0001"),
        Some(Entry::Post(_))
    ));
    let quote_body = body.replace("user_mentioned_you", "user_quoted_you");
    let all = Contract
        .read(NOTIFICATIONS_ADDRESS, &quote_body)
        .unwrap()
        .unwrap();
    assert!(
        matches!(all.page.entries.iter().find(|entry| entry.identifier().0 == "notification-quote0001"), Some(Entry::Notification(notification)) if notification.notification.kind == basalt_model::NotificationKind::Quoted)
    );
    let mentions = Contract
        .read(MENTIONS_ADDRESS, &quote_body)
        .unwrap()
        .unwrap();
    assert!(matches!(
        mentions
            .page
            .entries
            .iter()
            .find(|entry| entry.identifier().0 == "notification-quote0001"),
        Some(Entry::Post(_))
    ));
}

#[test]
fn a_bookmarks_page_maps_to_its_surface() {
    let capture = Contract
        .read(BOOKMARKS_ADDRESS, &fixture_in("bookmarks", "page"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(capture.surface, Surface::Bookmarks);
    assert_eq!(capture.page.entries.len(), 2);
    assert_eq!(capture.page.requested, None);
    assert!(capture.header.is_none());
}

#[test]
fn a_bookmarks_page_carries_the_requested_cursor() {
    let capture = Contract
        .read(BOOKMARKS_CURSOR_ADDRESS, &fixture_in("bookmarks", "end"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(
        capture.page.requested.map(|cursor| cursor.0),
        Some(String::from("HBbBottomBookmarks0001"))
    );
}

#[test]
fn a_search_operation_maps_each_product_to_its_surface() {
    let cases = [
        ("Top", "top", SearchTab::Top),
        ("Latest", "top", SearchTab::Latest),
        ("People", "people", SearchTab::People),
        ("Media", "media", SearchTab::Media),
    ];
    for (product, name, tab) in cases {
        let capture = Contract
            .read(&search_address(product), &search_fixture(name))
            .expect("the page parses")
            .expect("the search operation is read");
        assert_eq!(
            capture.surface,
            Surface::Search {
                query: String::from("calm"),
                tab
            },
            "{product}"
        );
        assert!(!capture.page.entries.is_empty(), "{product}");
    }
}

#[test]
fn an_unsupported_or_missing_product_is_ignored() {
    for product in ["Unknown", "Setings", ""] {
        let result = Contract
            .read(&search_address(product), &search_fixture("top"))
            .expect("the page parses");
        assert!(result.is_none(), "the product {product} is ignored");
    }
    let result = Contract
        .read(
            "https://api.x.com/graphql/hash/SearchByRawQuery?variables=%7B%7D",
            &search_fixture("top"),
        )
        .expect("the missing product is ignored");
    assert!(result.is_none());
}

#[test]
fn a_media_search_keeps_only_posts_with_media() {
    let mut body: serde_json::Value =
        serde_json::from_str(&search_fixture("media")).expect("the fixture parses");
    body["data"]["search_by_raw_query"]["search_timeline"]["timeline"]["instructions"][2]["entries"]
        [2]["content"]["items"][0]["item"]["content"]["tweet_results"]["result"]["media_entities2"] =
        serde_json::json!([]);
    let body = body.to_string();
    let capture = Contract
        .read(&search_address("Media"), &body)
        .expect("the page parses")
        .expect("the media search is read");
    assert_eq!(capture.page.entries.len(), 1);
    for entry in &capture.page.entries {
        match entry {
            basalt_model::Entry::Post(entry) => {
                assert!(
                    !entry.post.media.is_empty(),
                    "{} has media",
                    entry.identifier.0
                );
            }
            _ => panic!("a media tab entry is a post"),
        }
    }
}

#[test]
fn a_search_page_carries_the_cursor_it_asked_for() {
    let capture = Contract
        .read(
            &search_address_with("Top", Some("DAACCgACSearchBottom0001")),
            &search_fixture("top"),
        )
        .expect("the page parses")
        .expect("the search operation is read");
    assert_eq!(
        capture.page.requested,
        Some(Cursor(String::from("DAACCgACSearchBottom0001")))
    );
}

#[test]
fn the_hook_watches_every_read_operation_and_then_every_mutation() {
    let hook = Contract.hook().expect("the hook is built");
    assert!(hook.ends_with(
        r#"(["HomeTimeline","HomeLatestTimeline","HomeLatestTimelineQuery","BookmarkTimeline","listsManagementQuery","ListByIdQuery","ListTimeline","SearchByRawQuery","ExploreSidebar","ExplorePage","exploreSidebarQuery","explorePageQuery","UserByScreenName","UserOriginalsTimeline","UserRepliesTimeline","UserVideoTimeline","TweetDetail","TweetResultByRestId","NotificationsTimeline","FavoriteTweet","UnfavoriteTweet","CreateRetweet","DeleteRetweet","CreateBookmark","DeleteBookmark","CreateTweet"]);"#
    ));
}

#[test]
fn the_page_scripts_are_called_as_single_function_expressions() {
    let hook = Contract.hook().expect("the hook is built");
    assert!(hook.starts_with("((operations) =>"));
    assert!(hook.contains("})([\""));
    assert!(Contract.navigator().ends_with('}'));
    assert!(Contract.actor().ends_with('}'));
}

#[test]
fn each_profile_operation_maps_to_its_tab() {
    let cases = [
        ("UserByScreenName", "header", ProfileTab::Posts, true),
        ("UserOriginalsTimeline", "posts", ProfileTab::Posts, false),
        ("UserRepliesTimeline", "replies", ProfileTab::Replies, false),
        ("UserVideoTimeline", "videos", ProfileTab::Media, false),
    ];
    for (operation, name, tab, has_header) in cases {
        let capture = Contract
            .read(
                &format!("https://api.x.com/graphql/hash/{operation}?variables=%7B%22userId%22%3A%224200000001%22%7D"),
                &profile_fixture(name),
            )
            .expect("the page parses")
            .expect("the operation is read");
        match capture.surface {
            Surface::Profile { tab: found, .. } => assert_eq!(found, tab, "{operation}"),
            other => panic!("{operation} mapped to {other:?}"),
        }
        assert_eq!(capture.header.is_some(), has_header, "{operation}");
        if !has_header {
            assert_eq!(capture.profile_identifier.unwrap().0, "4200000001");
        }
    }
}

#[test]
fn the_profile_header_names_the_handle_of_the_response() {
    let capture = Contract
        .read(
            "https://api.x.com/graphql/hash/UserByScreenName",
            &profile_fixture("header"),
        )
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(
        capture.surface,
        Surface::Profile {
            handle: String::from("juniperhale"),
            tab: ProfileTab::Posts,
        }
    );
    assert!(capture.page.entries.is_empty());
}

#[test]
fn a_profile_timeline_without_a_user_identifier_is_ignored() {
    let capture = Contract
        .read(
            "https://api.x.com/graphql/hash/UserOriginalsTimeline",
            &profile_fixture("posts"),
        )
        .expect("the request parses");
    assert!(capture.is_none());
}

#[test]
fn the_posts_tab_carries_its_pinned_post_once() {
    let first = Contract
        .read(
            "https://api.x.com/graphql/hash/UserOriginalsTimeline?variables=%7B%22userId%22%3A%224200000001%22%7D",
            &profile_fixture("posts"),
        )
        .expect("the page parses")
        .expect("the operation is read");
    let pinned = post_entry(&first.page.entries[0]);
    assert!(pinned.is_pinned);
    assert_eq!(pinned.identifier.0, "tweet-1910000000000000001");
    let later = Contract
        .read(
            "https://api.x.com/graphql/hash/UserOriginalsTimeline?variables=%7B%22userId%22%3A%224200000001%22%2C%22cursor%22%3A%22DAAHCgABProfileBottom0001%22%7D",
            &profile_fixture("posts"),
        )
        .expect("the page parses")
        .expect("the operation is read");
    assert!(
        later
            .page
            .entries
            .iter()
            .all(|entry| !post_entry(entry).is_pinned)
    );
}

#[test]
fn the_lists_overview_becomes_one_list_entry_per_list() {
    let capture = Contract
        .read(LISTS_ADDRESS, &fixture_in("lists", "overview"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(capture.surface, Surface::Lists);
    assert!(
        capture
            .page
            .entries
            .iter()
            .all(|entry| matches!(entry, Entry::List(_)))
    );
    let sections = capture
        .page
        .entries
        .iter()
        .map(|entry| match entry {
            Entry::List(entry) => (entry.section.clone(), entry.list.name.clone()),
            _ => panic!("expected a list entry"),
        })
        .collect::<Vec<_>>();
    assert_eq!(
        sections,
        [
            (
                Some(String::from("Discover new Lists")),
                String::from("Field notes")
            ),
            (
                Some(String::from("Discover new Lists")),
                String::from("Slow web")
            ),
            (
                Some(String::from("Your Lists")),
                String::from("Close friends")
            ),
        ]
    );
}

#[test]
fn a_lists_overview_carries_its_continuation_cursors() {
    let body = r#"{"data":{"viewer_v2":{"list_management_timeline":{"timeline":{"instructions":[{"__typename":"TimelineAddEntries","entries":[{"entry_id":"cursor-top","content":{"__typename":"TimelineTimelineCursor","cursor_type":"Top","value":"top"}},{"entry_id":"cursor-bottom","content":{"__typename":"TimelineTimelineCursor","cursor_type":"Bottom","value":"next"}}]}]}}}}}"#;
    let capture = Contract.read(LISTS_ADDRESS, body).unwrap().unwrap();
    assert_eq!(capture.page.top.unwrap().0, "top");
    assert_eq!(capture.page.bottom.unwrap().0, "next");
    let continued = Contract
        .read(
            &format!("{LISTS_ADDRESS}?variables=%7B%22cursor%22%3A%22next%22%7D"),
            body,
        )
        .unwrap()
        .unwrap();
    assert_eq!(continued.page.requested.unwrap().0, "next");
}

#[test]
fn a_list_header_and_a_list_timeline_share_their_surface() {
    let header = Contract
        .read(LIST_HEADER_ADDRESS, &fixture_in("lists", "header"))
        .expect("the header parses")
        .expect("the operation is read");
    assert_eq!(
        header.surface,
        Surface::List {
            identifier: String::from("1960000000000000004")
        }
    );
    assert!(matches!(header.header, Some(Header::List(_))));
    assert_eq!(header.page, Page::default());

    let page = Contract
        .read(LIST_TIMELINE_ADDRESS, &fixture_in("lists", "timeline"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(page.surface, header.surface);
    assert_eq!(page.page.entries.len(), 3);
    assert_eq!(page.page.requested, None);
    assert!(page.header.is_none());
}

#[test]
fn a_list_timeline_that_also_carries_the_list_only_captures_the_page() {
    let header = Contract
        .read(LIST_HEADER_ADDRESS, &fixture_in("lists", "page"))
        .expect("the header parses")
        .expect("the operation is read");
    assert!(matches!(header.header, Some(Header::List(_))));
    assert_eq!(header.page, Page::default());
    let capture = Contract
        .read(LIST_TIMELINE_ADDRESS, &fixture_in("lists", "page"))
        .expect("the page parses")
        .expect("the operation is read");
    assert_eq!(
        capture.surface,
        Surface::List {
            identifier: String::from("1960000000000000004")
        }
    );
    assert!(capture.header.is_none());
    assert_eq!(capture.page.entries.len(), 3);
}

#[test]
fn a_list_timeline_without_a_list_identifier_is_ignored() {
    let result = Contract
        .read(
            "https://api.x.com/graphql/hash/ListTimeline",
            &fixture_in("lists", "timeline"),
        )
        .expect("the page parses");
    assert!(result.is_none());
}

#[test]
fn a_trend_operation_carries_its_trends_and_no_page() {
    let capture = Contract
        .read(
            "https://api.x.com/graphql/hash/ExploreSidebar",
            &explore_fixture("sidebar"),
        )
        .expect("the page parses")
        .expect("the trend operation is read");
    assert!(!capture.trends.is_empty());
    assert_eq!(capture.page, Page::default());
}

#[test]
fn the_viewer_hand_over_is_read_only_from_its_own_address() {
    assert_eq!(
        Contract.viewer("https://x.com/i/basalt/viewer", "juniperhale"),
        Some(String::from("juniperhale"))
    );
    assert_eq!(
        Contract.viewer("https://x.com/i/basalt/viewer", "juniperhale\n"),
        Some(String::from("juniperhale"))
    );
    assert_eq!(
        Contract.viewer("https://x.com/i/basalt/viewer", "not a handle"),
        None
    );
    assert_eq!(Contract.viewer("https://x.com/i/basalt/viewer", ""), None);
    assert_eq!(Contract.viewer("https://x.com/home", "juniperhale"), None);
}
