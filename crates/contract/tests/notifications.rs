use std::fs;
use std::path::{Path, PathBuf};

use basalt_contract::notifications::read_notifications;
use basalt_model::{Fragment, Notification, NotificationKind, NotificationPage};

const FOLDER_VARIABLE: &str = "BASALT_RECORDED";
const OPERATION: &str = "NotificationsTimeline";

fn fixture(name: &str) -> String {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../fixtures/notifications")
        .join(format!("{name}.json"));
    fs::read_to_string(path).expect("the fixture exists")
}

fn page(name: &str) -> NotificationPage {
    read_notifications(&fixture(name))
        .expect("the fixture parses")
        .expect("the fixture is a notifications page")
}

fn notification<'a>(page: &'a NotificationPage, identifier: &str) -> &'a Notification {
    page.notifications
        .iter()
        .find(|notification| notification.identifier.0 == identifier)
        .unwrap_or_else(|| panic!("the notification {identifier} is on the page"))
}

fn plain(text: &str) -> Vec<Fragment> {
    vec![Fragment::Text {
        text: String::from(text),
    }]
}

#[test]
fn every_readable_notification_is_kept_in_order_and_the_rest_is_skipped() {
    let identifiers: Vec<String> = page("all")
        .notifications
        .into_iter()
        .map(|notification| notification.identifier.0)
        .collect();
    assert_eq!(
        identifiers,
        vec![
            "notification-like0001",
            "notification-follow0001",
            "notification-repost0001",
            "notification-recommend0001",
            "notification-milestone0001",
            "notification-mention0001",
            "notification-quote0001",
        ]
    );
}

#[test]
fn both_cursors_are_read() {
    let page = page("all");
    assert_eq!(
        page.top.map(|cursor| cursor.0).as_deref(),
        Some("DAACDAABCgABTopSynthetic0001")
    );
    assert_eq!(
        page.bottom.map(|cursor| cursor.0).as_deref(),
        Some("DAACDAABCgABBottomSynthetic0001")
    );
}

#[test]
fn the_icon_decides_the_kind_of_a_site_notification() {
    let page = page("all");
    let kind = |identifier: &str| notification(&page, identifier).kind;
    assert_eq!(kind("notification-like0001"), NotificationKind::Liked);
    assert_eq!(kind("notification-follow0001"), NotificationKind::Followed);
    assert_eq!(kind("notification-repost0001"), NotificationKind::Reposted);
    assert_eq!(kind("notification-recommend0001"), NotificationKind::Other);
}

#[test]
fn a_crowd_shows_a_few_people_and_keeps_the_total() {
    let page = page("all");
    let like = notification(&page, "notification-like0001");
    assert_eq!(like.people_count, 10);
    assert_eq!(like.people.len(), 8);
    let first = &like.people[0];
    assert_eq!(first.handle, "reader1");
    assert_eq!(first.name, "reader1");
    assert_eq!(
        first.avatar.as_deref(),
        Some("https://media.example.com/profile/reader1_200x200.jpg")
    );
}

#[test]
fn a_site_notification_keeps_its_message_time_and_address() {
    let page = page("all");
    let like = notification(&page, "notification-like0001");
    assert_eq!(like.message, plain("reader1 and 9 others liked your post"));
    assert_eq!(like.created_at, "2025-12-05T04:19:09Z");
    assert_eq!(
        like.target.as_deref(),
        Some("https://x.com/basaltreader/status/1900000000000000401")
    );
}

#[test]
fn the_referenced_post_is_read_with_its_text_and_counts() {
    let page = page("all");
    let post = notification(&page, "notification-like0001")
        .post
        .as_ref()
        .expect("the like refers to a post");
    assert_eq!(post.identifier.0, "1900000000000000401");
    assert_eq!(post.author.handle, "basaltreader");
    assert_eq!(post.text, plain("A quiet morning with the feed"));
    assert_eq!(post.counts.likes, 12);
    assert_eq!(post.created_at, "");
}

#[test]
fn a_follow_refers_to_no_post() {
    let page = page("all");
    let follow = notification(&page, "notification-follow0001");
    assert!(follow.post.is_none());
    assert_eq!(follow.people_count, 2);
    assert_eq!(follow.people.len(), 2);
}

#[test]
fn an_unknown_kind_keeps_its_message_and_drops_an_address_that_is_not_a_web_page() {
    let page = page("all");
    let milestone = notification(&page, "notification-milestone0001");
    assert_eq!(milestone.kind, NotificationKind::Other);
    assert_eq!(
        milestone.message,
        plain("Your account reached a new milestone")
    );
    assert!(milestone.people.is_empty());
    assert_eq!(milestone.people_count, 0);
    assert_eq!(milestone.target, None);
}

#[test]
fn a_mention_is_a_full_post_from_its_author() {
    let page = page("all");
    let mention = notification(&page, "notification-mention0001");
    assert_eq!(mention.kind, NotificationKind::Mentioned);
    assert_eq!(mention.message, plain("Iris Fenwick mentioned you"));
    assert_eq!(mention.people_count, 1);
    assert_eq!(mention.people[0].name, "Iris Fenwick");
    let post = mention.post.as_ref().expect("a mention carries its post");
    assert_eq!(mention.created_at, post.created_at);
    assert_eq!(mention.target.as_deref(), Some(post.permalink.as_str()));
    assert!(matches!(
        post.text.first(),
        Some(Fragment::Mention { handle, .. }) if handle == "basaltreader"
    ));
}

#[test]
fn a_tweet_entry_is_a_mention_even_if_it_quotes_another_post() {
    let page = page("all");
    let mention = notification(&page, "notification-quote0001");
    assert_eq!(mention.kind, NotificationKind::Mentioned);
    let quoted = mention
        .post
        .as_ref()
        .and_then(|post| post.quote.as_deref())
        .expect("the mention carries its quoted post");
    assert_eq!(quoted.text, plain("Notes on slow reading"));
}

#[test]
fn the_mentions_tab_reads_the_same_way() {
    let page = page("mentions");
    assert_eq!(page.notifications.len(), 1);
    assert_eq!(page.notifications[0].kind, NotificationKind::Mentioned);
    assert!(page.bottom.is_some());
}

#[test]
fn a_page_with_only_a_top_cursor_has_no_notifications() {
    let page = page("empty");
    assert!(page.notifications.is_empty());
    assert!(page.top.is_some());
    assert!(page.bottom.is_none());
}

#[test]
fn a_response_without_the_notifications_timeline_is_not_a_page() {
    assert_eq!(
        read_notifications(r#"{"data":{}}"#).expect("the response parses"),
        None
    );
}

#[test]
fn a_notification_sorted_above_the_last_read_mark_is_unread() {
    let marks: Vec<bool> = page("unread")
        .notifications
        .iter()
        .map(|notification| notification.is_unread)
        .collect();
    assert_eq!(marks, vec![true, true, false]);
}

#[test]
fn no_notification_is_unread_when_the_page_carries_no_last_read_mark() {
    assert!(
        page("all")
            .notifications
            .iter()
            .all(|notification| !notification.is_unread)
    );
}

#[test]
fn a_body_that_is_not_json_is_an_error() {
    assert!(read_notifications("not json").is_err());
}

#[derive(Debug, Default)]
struct Totals {
    responses: usize,
    notifications: usize,
    with_post: usize,
    with_people: usize,
    liked: usize,
    reposted: usize,
    followed: usize,
    mentioned: usize,
    quoted: usize,
    other: usize,
}

#[test]
#[ignore = "set BASALT_RECORDED to the folder of recorded responses and run with --ignored"]
fn every_recorded_notifications_response_yields_readable_notifications() {
    let Some(folder) = std::env::var_os(FOLDER_VARIABLE).map(PathBuf::from) else {
        return;
    };
    let mut responses = fs::read_dir(folder.join(OPERATION))
        .expect("the recorded folder is readable")
        .map(|item| item.expect("a folder item").path())
        .filter(|path| {
            path.extension()
                .is_some_and(|extension| extension == "json")
        })
        .collect::<Vec<_>>();
    responses.sort();
    assert!(!responses.is_empty(), "no recorded responses in the folder");

    let mut totals = Totals::default();
    for path in &responses {
        let response = path.display().to_string();
        let body = fs::read_to_string(path).expect("the response is readable");
        let page = read_notifications(&body)
            .expect("the response parses")
            .expect("the response is a notifications page");
        assert!(page.top.is_some(), "no top cursor in {response}");
        for notification in &page.notifications {
            assert!(
                !notification.message.is_empty() || notification.post.is_some(),
                "a notification without message or post in {response}"
            );
            assert!(
                !notification.created_at.is_empty(),
                "a notification without time in {response}"
            );
            totals.notifications += 1;
            totals.with_post += usize::from(notification.post.is_some());
            totals.with_people += usize::from(!notification.people.is_empty());
            match notification.kind {
                NotificationKind::Liked => totals.liked += 1,
                NotificationKind::Reposted => totals.reposted += 1,
                NotificationKind::Followed => totals.followed += 1,
                NotificationKind::Mentioned => totals.mentioned += 1,
                NotificationKind::Quoted => totals.quoted += 1,
                NotificationKind::Other => totals.other += 1,
            }
        }
        totals.responses += 1;
    }
    println!("{totals:?}");
}
