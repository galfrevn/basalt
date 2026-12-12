use std::sync::Arc;

use basalt_model::{HomeTab, NotificationsTab, PostIdentifier, Surface};
use serde::Serialize;

use crate::Core;

pub struct Cached(pub Arc<Core>);

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Summary {
    surface: &'static str,
    count: usize,
    updated_at: u64,
}

fn surface(name: &str) -> Option<Surface> {
    match name {
        "home-for-you" => Some(Surface::Home {
            tab: HomeTab::ForYou,
        }),
        "home-following" => Some(Surface::Home {
            tab: HomeTab::Following,
        }),
        "bookmarks" => Some(Surface::Bookmarks),
        "notifications" => Some(Surface::Notifications {
            tab: NotificationsTab::All,
        }),
        _ => None,
    }
}

impl basalt_bridge::Cache for Cached {
    fn feed(&self, name: &str) -> Option<String> {
        self.0.cached_feed(&surface(name)?).ok().flatten()
    }

    fn post(&self, identifier: &str) -> Option<String> {
        self.0
            .cached_post(&PostIdentifier(identifier.to_string()))
            .ok()
            .flatten()
    }

    fn surfaces(&self) -> String {
        let summaries = [
            "home-for-you",
            "home-following",
            "bookmarks",
            "notifications",
        ]
        .into_iter()
        .filter_map(|name| {
            let metadata = self.0.cached_feed_metadata(&surface(name)?)?;
            Some(Summary {
                surface: name,
                count: metadata.count,
                updated_at: metadata.updated_at,
            })
        })
        .collect::<Vec<_>>();
        serde_json::to_string(&summaries).unwrap_or_else(|_| String::from("[]"))
    }
}
