use basalt_model::{
    Capture, Entry, EntryIdentifier, Notification, NotificationEntry, NotificationKind,
    NotificationPage, NotificationsTab, Page, PostEntry, Surface,
};

use crate::error::ContractError;
use crate::notifications::read_notifications;
use crate::request::Request;

#[derive(Default, serde::Deserialize)]
struct NotificationsVariables {
    #[serde(rename = "timelineType", default)]
    timeline_type: NotificationsTimelineType,
}

#[derive(Default, serde::Deserialize)]
#[serde(untagged)]
enum NotificationsTimelineType {
    Name(String),
    Unsupported(serde::de::IgnoredAny),
    #[default]
    #[serde(skip)]
    Missing,
}

pub(crate) fn read(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(tab) = tab_of(request) else {
        return Ok(None);
    };
    let Some(notification_page) = read_notifications(body)? else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::Notifications { tab },
        page: page_of(request, notification_page, tab),
        header: None,
        profile_identifier: None,
        trends: Vec::new(),
    }))
}

fn tab_of(request: &Request) -> Option<NotificationsTab> {
    match request.variables::<NotificationsVariables>().timeline_type {
        NotificationsTimelineType::Missing => Some(NotificationsTab::All),
        NotificationsTimelineType::Name(name) if name == "All" => Some(NotificationsTab::All),
        NotificationsTimelineType::Name(name) if name == "Mentions" => {
            Some(NotificationsTab::Mentions)
        }
        _ => None,
    }
}

fn page_of(request: &Request, notification_page: NotificationPage, tab: NotificationsTab) -> Page {
    Page {
        focal_position: None,
        entries: notification_page
            .notifications
            .into_iter()
            .map(|notification| entry_of(notification, tab))
            .collect(),
        requested: request.cursor(),
        top: notification_page.top,
        bottom: notification_page.bottom,
        is_placeholder: false,
    }
}

fn entry_of(mut notification: Notification, tab: NotificationsTab) -> Entry {
    let identifier = EntryIdentifier(notification.identifier.0.clone());
    if (tab == NotificationsTab::Mentions || notification.kind == NotificationKind::Mentioned)
        && let Some(post) = notification.post.take()
    {
        return Entry::Post(PostEntry {
            reply_to: None,
            identifier,
            post,
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        });
    }
    Entry::Notification(NotificationEntry {
        identifier,
        notification,
    })
}
