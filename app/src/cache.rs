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
    fn feed(&self, name: &str) -> Result<Option<String>, basalt_bridge::SignedOut> {
        let Some(surface) = surface(name) else {
            return Ok(None);
        };
        self.0
            .cached_feed(&surface)
            .map_err(|_| basalt_bridge::SignedOut)
    }

    fn post(&self, identifier: &str) -> Result<Option<String>, basalt_bridge::SignedOut> {
        self.0
            .cached_post(&PostIdentifier(identifier.to_string()))
            .map_err(|_| basalt_bridge::SignedOut)
    }

    fn surfaces(&self) -> Result<String, basalt_bridge::SignedOut> {
        let mut summaries = Vec::new();
        for name in [
            "home-for-you",
            "home-following",
            "bookmarks",
            "notifications",
        ] {
            let metadata = self
                .0
                .cached_feed_metadata(&surface(name).expect("known surface"))
                .map_err(|_| basalt_bridge::SignedOut)?;
            if let Some(metadata) = metadata {
                summaries.push(Summary {
                    surface: name,
                    count: metadata.count,
                    updated_at: metadata.updated_at,
                });
            }
        }
        Ok(serde_json::to_string(&summaries).unwrap_or_else(|_| String::from("[]")))
    }
}
