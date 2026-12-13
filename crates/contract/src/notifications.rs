use basalt_model::{
    Author, Cursor, Fragment, Notification, NotificationIdentifier, NotificationKind,
    NotificationPage,
};

use crate::date::format_instant;
use crate::error::ContractError;
use crate::post::{build_author, build_post};
use crate::wire::notification::{
    NotificationsEntry, NotificationsEntryContent, NotificationsInstruction,
    NotificationsItemContent, NotificationsResponse, WireNotification, WireRichText,
};
use crate::wire::timeline::WireCursorType;
use crate::wire::tweet::{TweetResult, TweetResults};

const MOST_PEOPLE_SHOWN: usize = 8;
const SECURE_SCHEME: &str = "https://";

pub fn read_notifications(body: &str) -> Result<Option<NotificationPage>, ContractError> {
    let response: NotificationsResponse = serde_json::from_str(body)?;
    let Some(timeline) = response
        .data
        .and_then(|data| data.viewer_v2)
        .and_then(|viewer| viewer.user_results)
        .and_then(|results| results.result)
        .and_then(|user| user.notification_timeline)
        .and_then(|notifications| notifications.timeline)
    else {
        return Ok(None);
    };
    let instructions: Vec<NotificationsInstruction> = timeline
        .instructions
        .into_iter()
        .filter_map(|instruction| instruction.0)
        .collect();
    let last_read = instructions
        .iter()
        .find_map(|instruction| match instruction {
            NotificationsInstruction::MarkUnreadAbove { sort_index } => {
                sort_index.parse::<u64>().ok()
            }
            _ => None,
        });
    let mut page = NotificationPage::default();
    let entries = instructions
        .into_iter()
        .flat_map(|instruction| match instruction {
            NotificationsInstruction::AddEntries { entries } => entries,
            _ => Vec::new(),
        })
        .filter_map(|entry| entry.0);
    for entry in entries {
        place(&mut page, entry, last_read);
    }
    Ok(Some(page))
}

fn arrived_after(sort_index: &str, last_read: Option<u64>) -> bool {
    match (sort_index.parse::<u64>(), last_read) {
        (Ok(position), Some(mark)) => position > mark,
        _ => false,
    }
}

fn place(page: &mut NotificationPage, entry: NotificationsEntry, last_read: Option<u64>) {
    match entry.content {
        NotificationsEntryContent::Cursor { value, cursor_type } => match cursor_type {
            WireCursorType::Top => page.top = Some(Cursor(value)),
            WireCursorType::Bottom => page.bottom = Some(Cursor(value)),
            WireCursorType::Other => {}
        },
        NotificationsEntryContent::Item {
            content,
            client_event_info,
        } => {
            let identifier = NotificationIdentifier(entry.identifier);
            let is_unread = arrived_after(&entry.sort_index, last_read);
            let notification = match content {
                NotificationsItemContent::Notification(notification) => {
                    Some(from_site(identifier, &notification, is_unread))
                }
                NotificationsItemContent::Tweet { tweet_results } => {
                    let is_quote = client_event_info
                        .and_then(|event| event.element)
                        .is_some_and(|element| element == "user_quoted_you");
                    from_post(identifier, &tweet_results, is_quote, is_unread)
                }
                NotificationsItemContent::Unknown => None,
            };
            page.notifications.extend(notification);
        }
        NotificationsEntryContent::Unknown => {}
    }
}

fn from_site(
    identifier: NotificationIdentifier,
    notification: &WireNotification,
    is_unread: bool,
) -> Notification {
    let template = notification.template.as_ref();
    let from_users = template.map_or(&[][..], |template| &template.from_users);
    let people: Vec<Author> = from_users
        .iter()
        .filter_map(|reference| reference.0.as_ref()?.id_results.as_ref()?.result.as_ref())
        .filter_map(build_author)
        .take(MOST_PEOPLE_SHOWN)
        .collect();
    let post = template
        .into_iter()
        .flat_map(|template| &template.target_objects)
        .filter_map(|reference| reference.0.as_ref()?.id_results.as_ref()?.result.as_ref())
        .filter_map(TweetResult::tweet)
        .find_map(|tweet| build_post(tweet, true));
    Notification {
        identifier,
        kind: kind_of(notification.icon.as_deref()),
        people_count: u32::try_from(from_users.len()).unwrap_or(u32::MAX),
        people,
        message: notification
            .rich_message
            .as_ref()
            .map(message_of)
            .unwrap_or_default(),
        created_at: notification
            .timestamp_ms
            .as_deref()
            .and_then(format_instant)
            .unwrap_or_default(),
        post,
        target: notification
            .url
            .as_ref()
            .and_then(|url| url.url.clone())
            .filter(|address| address.starts_with(SECURE_SCHEME)),
        is_unread,
    }
}

fn kind_of(icon: Option<&str>) -> NotificationKind {
    match icon {
        Some("heart_icon") => NotificationKind::Liked,
        Some("retweet_icon") => NotificationKind::Reposted,
        Some("person_icon") => NotificationKind::Followed,
        _ => NotificationKind::Other,
    }
}

fn message_of(rich_text: &WireRichText) -> Vec<Fragment> {
    let text = rich_text.text.trim();
    if text.is_empty() {
        return Vec::new();
    }
    vec![Fragment::Text {
        text: text.to_string(),
    }]
}

fn said(kind: NotificationKind) -> &'static str {
    match kind {
        NotificationKind::Quoted => "quoted your post",
        _ => "mentioned you",
    }
}

fn from_post(
    identifier: NotificationIdentifier,
    results: &TweetResults,
    is_quote: bool,
    is_unread: bool,
) -> Option<Notification> {
    let post = build_post(results.result.as_ref()?.tweet()?, true)?;
    let kind = if is_quote {
        NotificationKind::Quoted
    } else {
        NotificationKind::Mentioned
    };
    Some(Notification {
        identifier,
        kind,
        message: vec![Fragment::Text {
            text: format!("{} {}", post.author.name, said(kind)),
        }],
        people: vec![post.author.clone()],
        people_count: 1,
        created_at: post.created_at.clone(),
        target: Some(post.permalink.clone()),
        post: Some(post),
        is_unread,
    })
}
