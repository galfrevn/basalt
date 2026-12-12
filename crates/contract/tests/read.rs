use std::fs;
use std::path::Path;

use basalt_contract::Contract;
use basalt_model::{
    Entry, Fragment, Header, HomeTab, Location, Media, Page, Photo, PostEntry, Site, Surface, Video,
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
        Some("https://media.example.com/profile/adaquill_bigger.jpg")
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
            source: String::from("https://media.example.com/media/harbor.jpg"),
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
            "https://media.example.com/media/garden-one.jpg",
            "https://media.example.com/media/garden-two.jpg",
            "https://media.example.com/media/garden-three.jpg",
            "https://media.example.com/media/garden-four.jpg",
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
            poster: String::from("https://media.example.com/thumb/storm.jpg"),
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
            poster: String::from("https://media.example.com/thumb/celebration.jpg"),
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
        [Media::Photo(Photo { source, .. })] if source == "https://media.example.com/media/loaf.jpg"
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
fn the_hook_watches_every_read_operation() {
    let hook = Contract.hook().expect("the hook is built");
    assert!(hook.ends_with(
        r#"(["HomeTimeline","HomeLatestTimeline","HomeLatestTimelineQuery","BookmarkTimeline","listsManagementQuery","ListByIdQuery","ListTimeline"]);"#
    ));
}
