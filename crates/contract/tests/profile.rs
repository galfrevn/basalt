use std::fs;
use std::path::{Path, PathBuf};

use basalt_contract::profile::{UserTimeline, read_profile, read_user_timeline};
use basalt_model::{Cursor, Fragment, Media, Profile, Website};

mod support;
use support::post_entry;

const FOLDER_VARIABLE: &str = "BASALT_RECORDED";
const POSTS_ADDRESS: &str = "https://api.x.com/graphql/hash/UserOriginalsTimeline";
const MORE_ADDRESS: &str = "https://api.x.com/graphql/hash/UserOriginalsTimeline?variables=%7B%22count%22%3A20%2C%22cursor%22%3A%22DAAHCgABProfileBottom0001%22%7D";
const REPLIES_ADDRESS: &str = "https://api.x.com/graphql/hash/UserRepliesTimeline";
const VIDEOS_ADDRESS: &str = "https://api.x.com/graphql/hash/UserVideoTimeline";

fn fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/profile")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn header() -> Profile {
    read_profile(&fixture("header"))
        .expect("the header parses")
        .expect("the header is a profile")
}

fn timeline(address: &str, name: &str) -> UserTimeline {
    read_user_timeline(address, &fixture(name))
        .expect("the timeline parses")
        .expect("the response is a user timeline")
}

fn identifiers(timeline: &UserTimeline) -> Vec<&str> {
    timeline
        .page
        .entries
        .iter()
        .map(|entry| entry.identifier().0.as_str())
        .collect()
}

fn plain(text: &str) -> Fragment {
    Fragment::Text {
        text: String::from(text),
    }
}

#[test]
fn the_header_reads_name_handle_counts_and_join_date() {
    let profile = header();
    assert_eq!(profile.identifier.0, "4200000001");
    assert_eq!(profile.name, "Juniper Hale");
    assert_eq!(profile.handle, "juniperhale");
    assert_eq!(profile.permalink, "https://x.com/juniperhale");
    assert_eq!(profile.followers, 2604);
    assert_eq!(profile.following, 422);
    assert_eq!(profile.posts, 4044);
    assert_eq!(profile.media_posts, 57);
    assert_eq!(profile.joined_at.as_deref(), Some("2018-10-10T20:19:24Z"));
    assert_eq!(profile.location.as_deref(), Some("Harbor Town"));
    assert!(profile.is_verified);
    assert!(!profile.is_protected);
}

#[test]
fn the_avatar_and_banner_use_their_large_sizes() {
    let profile = header();
    assert_eq!(
        profile.avatar.as_deref(),
        Some("https://media.example.com/profile/juniperhale_400x400.jpg")
    );
    assert_eq!(
        profile.banner.as_deref(),
        Some("https://media.example.com/banners/4200000001/1765000000/1500x500")
    );
}

#[test]
fn the_bio_expands_links_and_keeps_mentions_and_tags() {
    assert_eq!(
        header().bio,
        vec![
            plain("Gardener and note keeper. Notes at "),
            Fragment::Link {
                label: String::from("notes.example.com"),
                target: String::from("https://notes.example.com"),
            },
            plain(" with "),
            Fragment::Mention {
                handle: String::from("rowanpike"),
                target: String::from("https://x.com/rowanpike"),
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
fn the_website_shows_its_short_label_and_opens_the_full_address() {
    assert_eq!(
        header().website,
        Some(Website {
            label: String::from("garden.example.com"),
            target: String::from("https://garden.example.com/"),
        })
    );
}

#[test]
fn the_relationship_to_the_reader_is_read_from_their_perspective() {
    let profile = header();
    assert_eq!(profile.is_followed_by_reader, Some(true));
    assert_eq!(profile.is_following_reader, Some(false));
}

#[test]
fn a_response_without_the_identity_is_not_a_profile() {
    assert_eq!(read_profile(&fixture("partial")).expect("parses"), None);
}

#[test]
fn an_unavailable_user_is_not_a_profile() {
    let body = r#"{"data":{"user_result_by_screen_name":{"id":"VXNlcg==","result":{"__typename":"UserUnavailable","reason":"Suspended"}}}}"#;
    assert_eq!(read_profile(body).expect("parses"), None);
    assert_eq!(
        read_user_timeline(POSTS_ADDRESS, body).expect("parses"),
        None
    );
}

#[test]
fn the_posts_tab_keeps_posts_and_conversations_in_order_and_skips_suggestions() {
    assert_eq!(
        identifiers(&timeline(POSTS_ADDRESS, "posts")),
        vec![
            "tweet-1910000000000000011",
            "tweet-1910000000000000012",
            "profile-originals-conversation-1910000000000000014-tweet-1910000000000000141",
            "profile-originals-conversation-1910000000000000014-tweet-1910000000000000142",
            "tweet-1910000000000000015",
        ]
    );
}

#[test]
fn the_pinned_post_is_returned_apart_from_the_page() {
    let posts = timeline(POSTS_ADDRESS, "posts");
    let pinned = posts.pinned.expect("the posts tab has a pinned post");
    let pinned = post_entry(&pinned);
    assert_eq!(pinned.identifier.0, "tweet-1910000000000000001");
    assert_eq!(pinned.post.author.handle, "juniperhale");
    assert_eq!(
        pinned.post.text,
        vec![plain("Start here: a short guide to my notes")]
    );
    assert!(
        posts
            .page
            .entries
            .iter()
            .all(|entry| entry.identifier() != &pinned.identifier)
    );
}

#[test]
fn a_user_timeline_carries_both_cursors_and_the_requested_one() {
    let first = timeline(POSTS_ADDRESS, "posts");
    assert_eq!(first.page.requested, None);
    assert_eq!(
        first.page.top,
        Some(Cursor(String::from("DAAHCgABProfileTop0001")))
    );
    assert_eq!(
        first.page.bottom,
        Some(Cursor(String::from("DAAHCgABProfileBottom0001")))
    );
    assert_eq!(
        timeline(MORE_ADDRESS, "posts").page.requested,
        Some(Cursor(String::from("DAAHCgABProfileBottom0001")))
    );
}

#[test]
fn a_timeline_that_ends_at_the_bottom_has_no_bottom_cursor() {
    let empty = timeline(POSTS_ADDRESS, "empty");
    assert!(empty.page.entries.is_empty());
    assert_eq!(empty.page.bottom, None);
    assert_eq!(
        empty.page.top,
        Some(Cursor(String::from("DAAHCgABEmptyTop0001")))
    );
    assert!(empty.pinned.is_some());
}

#[test]
fn the_replies_tab_keeps_each_conversation_with_the_post_replied_to() {
    let replies = timeline(REPLIES_ADDRESS, "replies");
    assert_eq!(
        identifiers(&replies),
        vec![
            "profile-conversation-1920000000000000011-tweet-1920000000000000111",
            "profile-conversation-1920000000000000011-tweet-1920000000000000112",
            "profile-conversation-1920000000000000012-tweet-1920000000000000121",
        ]
    );
    let handles: Vec<&str> = replies
        .page
        .entries
        .iter()
        .map(|entry| post_entry(entry).post.author.handle.as_str())
        .collect();
    assert_eq!(handles, vec!["rowanpike", "juniperhale", "juniperhale"]);
    assert_eq!(replies.pinned, None);
}

#[test]
fn the_video_tab_reads_posts_with_their_videos() {
    let videos = timeline(VIDEOS_ADDRESS, "videos");
    assert_eq!(videos.page.entries.len(), 2);
    for entry in &videos.page.entries {
        let entry = post_entry(entry);
        assert!(matches!(entry.post.media.as_slice(), [Media::Video(_)]));
    }
    assert_eq!(
        post_entry(&videos.page.entries[0]).post.text,
        vec![plain("Rain on the greenhouse roof")]
    );
}

#[test]
fn a_video_carries_the_whole_seconds_it_lasts() {
    let videos = timeline(VIDEOS_ADDRESS, "videos");
    let [Media::Video(video)] = post_entry(&videos.page.entries[0]).post.media.as_slice() else {
        panic!("the first video post carries one video")
    };
    assert_eq!(video.duration_seconds, Some(14));
}

#[test]
fn a_profile_header_is_not_a_user_timeline() {
    assert_eq!(
        read_user_timeline(POSTS_ADDRESS, &fixture("header")).expect("parses"),
        None
    );
}

#[derive(Debug, Default)]
struct Totals {
    profiles: usize,
    partial_profiles: usize,
    timelines: usize,
    entries: usize,
    pinned: usize,
    ended: usize,
    media: usize,
}

fn recorded(folder: &Path, operation: &str) -> Vec<(String, String)> {
    let Ok(items) = fs::read_dir(folder.join(operation)) else {
        return Vec::new();
    };
    let mut paths: Vec<PathBuf> = items
        .map(|item| item.expect("a folder item").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect();
    paths.sort();
    paths
        .into_iter()
        .map(|path| {
            let body = fs::read_to_string(&path).expect("the response is readable");
            let address = fs::read_to_string(path.with_extension("address"))
                .expect("the response has its address");
            (address.trim().to_string(), body)
        })
        .collect()
}

#[test]
#[ignore = "set BASALT_RECORDED to the folder of recorded operations and run with --ignored"]
fn every_recorded_profile_response_is_readable() {
    let Some(folder) = std::env::var_os(FOLDER_VARIABLE).map(PathBuf::from) else {
        return;
    };
    let mut totals = Totals::default();
    for (_, body) in recorded(&folder, "UserByScreenName") {
        match read_profile(&body).expect("the profile parses") {
            Some(profile) => {
                assert!(!profile.name.is_empty() && !profile.handle.is_empty());
                totals.profiles += 1;
            }
            None => totals.partial_profiles += 1,
        }
    }
    for operation in [
        "UserOriginalsTimeline",
        "UserRepliesTimeline",
        "UserVideoTimeline",
    ] {
        for (address, body) in recorded(&folder, operation) {
            let timeline = read_user_timeline(&address, &body)
                .expect("the timeline parses")
                .expect("the response is a user timeline");
            assert!(timeline.page.top.is_some(), "no top cursor in {operation}");
            for entry in timeline.page.entries.iter().chain(&timeline.pinned) {
                let entry = post_entry(entry);
                assert!(!entry.post.author.handle.is_empty());
                totals.media += entry.post.media.len();
            }
            totals.timelines += 1;
            totals.entries += timeline.page.entries.len();
            totals.pinned += usize::from(timeline.pinned.is_some());
            totals.ended += usize::from(timeline.page.bottom.is_none());
        }
    }
    assert!(totals.profiles > 0 && totals.timelines > 0);
    println!("{totals:?}");
}
