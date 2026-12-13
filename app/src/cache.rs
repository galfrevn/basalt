use std::sync::Arc;

use basalt_bridge::{Response, SignedOut, Summary};
use basalt_model::{CachedPost, HomeTab, NotificationsTab, PostIdentifier, Surface};

use crate::accounts::Accounts;

pub struct Cached(pub Arc<Accounts>);

fn surface(name: basalt_bridge::Surface) -> Surface {
    match name {
        basalt_bridge::Surface::HomeForYou => Surface::Home {
            tab: HomeTab::ForYou,
        },
        basalt_bridge::Surface::HomeFollowing => Surface::Home {
            tab: HomeTab::Following,
        },
        basalt_bridge::Surface::Bookmarks => Surface::Bookmarks,
        basalt_bridge::Surface::Notifications => Surface::Notifications {
            tab: NotificationsTab::All,
        },
    }
}

impl basalt_bridge::Cache for Cached {
    fn feed(&self, name: basalt_bridge::Surface) -> Result<Option<Response>, SignedOut> {
        self.0
            .active()
            .cached_feed(&surface(name))
            .map(|posts| posts.map(Response::Feed))
            .map_err(|_| SignedOut)
    }

    fn post(&self, identifier: &PostIdentifier) -> Result<Option<Response>, SignedOut> {
        self.0
            .active()
            .cached_post(identifier)
            .map(|post| {
                post.map(|post| match post {
                    CachedPost::Post(post) => Response::Post(post),
                    CachedPost::Conversation(posts) => Response::Conversation(posts),
                })
            })
            .map_err(|_| SignedOut)
    }

    fn thread(&self, identifier: &PostIdentifier) -> Result<Option<Response>, SignedOut> {
        self.0
            .active()
            .cached_thread(identifier)
            .map(|posts| posts.map(Response::Thread))
            .map_err(|_| SignedOut)
    }

    fn surfaces(&self) -> Result<Response, SignedOut> {
        let mut summaries = Vec::new();
        for name in [
            basalt_bridge::Surface::HomeForYou,
            basalt_bridge::Surface::HomeFollowing,
            basalt_bridge::Surface::Bookmarks,
            basalt_bridge::Surface::Notifications,
        ] {
            if let Some(metadata) = self
                .0
                .active()
                .cached_feed_metadata(&surface(name))
                .map_err(|_| SignedOut)?
            {
                summaries.push(Summary {
                    surface: name,
                    count: metadata.count,
                    updated_at: metadata.updated_at,
                });
            }
        }
        Ok(Response::Surfaces(summaries))
    }
}
