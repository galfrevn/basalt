use basalt_model::Surface;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Place {
    Feed,
    Conversation,
    Search,
}

impl Place {
    pub fn of(surface: &Surface) -> Self {
        match surface {
            Surface::Post { .. } => Self::Conversation,
            Surface::Search { .. } => Self::Search,
            _ => Self::Feed,
        }
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::{HomeTab, PostIdentifier, SearchTab, Surface};

    use super::Place;

    #[test]
    fn an_open_post_is_a_conversation_and_every_other_surface_is_a_feed() {
        assert_eq!(
            Place::of(&Surface::Post {
                identifier: PostIdentifier(String::from("post"))
            }),
            Place::Conversation
        );
        assert_eq!(
            Place::of(&Surface::Search {
                query: String::from("rust"),
                tab: SearchTab::Top
            }),
            Place::Search
        );
        assert_eq!(
            Place::of(&Surface::Home {
                tab: HomeTab::ForYou
            }),
            Place::Feed
        );
        assert_eq!(Place::of(&Surface::Bookmarks), Place::Feed);
    }
}
