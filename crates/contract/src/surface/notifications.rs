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
    timeline_type: Option<String>,
}

pub(crate) fn read(request: &Request, body: &str) -> Result<Option<Capture>, ContractError> {
    let Some(notification_page) = read_notifications(body)? else {
        return Ok(None);
    };
    Ok(Some(Capture {
        surface: Surface::Notifications {
            tab: tab_of(request),
        },
        page: page_of(request, notification_page),
        header: None,
    }))
}

fn tab_of(request: &Request) -> NotificationsTab {
    match request
        .variables::<NotificationsVariables>()
        .timeline_type
        .as_deref()
    {
        Some("Mentions") => NotificationsTab::Mentions,
        _ => NotificationsTab::All,
    }
}

fn page_of(request: &Request, notification_page: NotificationPage) -> Page {
    Page {
        entries: notification_page
            .notifications
            .into_iter()
            .map(entry_of)
            .collect(),
        requested: request.cursor(),
        top: notification_page.top,
        bottom: notification_page.bottom,
    }
}

fn entry_of(mut notification: Notification) -> Entry {
    let identifier = EntryIdentifier(notification.identifier.0.clone());
    if notification.kind == NotificationKind::Mentioned
        && let Some(post) = notification.post.take()
    {
        return Entry::Post(PostEntry {
            identifier,
            post,
            reposted_by: None,
            is_promoted: false,
            line: None,
        });
    }
    Entry::Notification(NotificationEntry {
        identifier,
        notification,
    })
}
