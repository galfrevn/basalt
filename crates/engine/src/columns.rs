use basalt_model::{Layout, Surface};

const MOST: usize = 3;
const FEWEST: usize = 2;

pub fn choose(surfaces: Vec<Surface>) -> Vec<Surface> {
    let mut chosen = Vec::with_capacity(MOST);
    let fallbacks = Layout::default().columns;
    for surface in surfaces.into_iter().map(normalize) {
        if chosen.len() < MOST && can_be_column(&surface) && !chosen.contains(&surface) {
            chosen.push(surface);
        }
    }
    for surface in fallbacks {
        if chosen.len() < FEWEST && !chosen.contains(&surface) {
            chosen.push(surface);
        }
    }
    chosen
}

fn can_be_column(surface: &Surface) -> bool {
    match surface {
        Surface::Post { .. } | Surface::Lists | Surface::History => false,
        Surface::Search { query, .. } => !query.trim().is_empty(),
        Surface::Profile { handle, .. } => !handle.is_empty(),
        Surface::Home { .. }
        | Surface::Notifications { .. }
        | Surface::Bookmarks
        | Surface::List { .. } => true,
    }
}

fn normalize(surface: Surface) -> Surface {
    match surface {
        Surface::Profile { handle, tab } => Surface::Profile {
            handle: handle.to_lowercase(),
            tab,
        },
        other => other,
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::{HomeTab, NotificationsTab, PostIdentifier, ProfileTab, SearchTab};

    use super::*;

    fn home(tab: HomeTab) -> Surface {
        Surface::Home { tab }
    }

    fn notifications() -> Surface {
        Surface::Notifications {
            tab: NotificationsTab::All,
        }
    }

    #[test]
    fn every_kind_of_reading_surface_can_be_a_column() {
        let chosen = choose(vec![
            Surface::List {
                identifier: String::from("42"),
            },
            Surface::Search {
                query: String::from("rust"),
                tab: SearchTab::Latest,
            },
            Surface::Profile {
                handle: String::from("Reader"),
                tab: ProfileTab::Media,
            },
        ]);
        assert_eq!(
            chosen,
            [
                Surface::List {
                    identifier: String::from("42"),
                },
                Surface::Search {
                    query: String::from("rust"),
                    tab: SearchTab::Latest,
                },
                Surface::Profile {
                    handle: String::from("reader"),
                    tab: ProfileTab::Media,
                },
            ]
        );
    }

    #[test]
    fn a_fourth_column_and_a_repeated_column_are_dropped() {
        let chosen = choose(vec![
            home(HomeTab::ForYou),
            home(HomeTab::ForYou),
            home(HomeTab::Following),
            Surface::Bookmarks,
            notifications(),
        ]);
        assert_eq!(
            chosen,
            [
                home(HomeTab::ForYou),
                home(HomeTab::Following),
                Surface::Bookmarks
            ]
        );
    }

    #[test]
    fn a_post_the_lists_overview_history_and_an_empty_search_never_become_columns() {
        let chosen = choose(vec![
            Surface::Post {
                identifier: PostIdentifier(String::from("1")),
            },
            Surface::Lists,
            Surface::History,
            Surface::Search {
                query: String::from("  "),
                tab: SearchTab::Top,
            },
            Surface::Bookmarks,
        ]);
        assert_eq!(chosen, [Surface::Bookmarks, home(HomeTab::ForYou)]);
    }

    #[test]
    fn fewer_than_two_columns_are_filled_from_the_default_columns() {
        assert_eq!(choose(Vec::new()), Layout::default().columns);
        assert_eq!(
            choose(vec![home(HomeTab::ForYou)]),
            [home(HomeTab::ForYou), notifications()]
        );
    }
}
