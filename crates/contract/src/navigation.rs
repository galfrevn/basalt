use basalt_model::{HomeTab, Navigation, NotificationsTab, ProfileTab, SearchTab, Surface};
use url::form_urlencoded;

use crate::error::ContractError;

const HANDLE_LENGTH: usize = 15;
const IDENTIFIER_LENGTH: usize = 20;

pub(crate) fn navigation(surface: &Surface) -> Result<Navigation, ContractError> {
    let path = match surface {
        Surface::Home { tab } => {
            return Ok(Navigation::Tab {
                index: match tab {
                    HomeTab::ForYou => 0,
                    HomeTab::Following => 1,
                },
            });
        }
        Surface::Profile { handle, tab } => {
            let handle = valid_handle(handle)?;
            match tab {
                ProfileTab::Posts => format!("/{handle}"),
                ProfileTab::Replies => format!("/{handle}/with_replies"),
                ProfileTab::Media => format!("/{handle}/media"),
            }
        }
        Surface::Post { identifier } => format!("/i/web/status/{}", valid_number(&identifier.0)?),
        Surface::Search { query, tab } => {
            let encoded = encoded_query(query)?;
            let filter = match tab {
                SearchTab::Top => "",
                SearchTab::Latest => "&f=live",
                SearchTab::People => "&f=user",
                SearchTab::Media => "&f=media",
            };
            format!("/search?q={encoded}&src=typed_query{filter}")
        }
        Surface::Notifications { tab, .. } => match tab {
            NotificationsTab::All => String::from("/notifications"),
            NotificationsTab::Mentions => String::from("/notifications/mentions"),
        },
        Surface::Bookmarks => String::from("/i/bookmarks"),
        Surface::Lists => String::from("/i/lists"),
        Surface::List { identifier } => format!("/i/lists/{}", valid_number(identifier)?),
        Surface::History => return Err(ContractError::Unreachable("a local surface")),
    };
    Ok(Navigation::Path { path })
}

pub(crate) fn valid_handle(handle: &str) -> Result<&str, ContractError> {
    let is_valid = (1..=HANDLE_LENGTH).contains(&handle.len())
        && handle
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_');
    is_valid
        .then_some(handle)
        .ok_or(ContractError::Unreachable("a handle"))
}

fn valid_number(identifier: &str) -> Result<&str, ContractError> {
    let is_valid = (1..=IDENTIFIER_LENGTH).contains(&identifier.len())
        && identifier.bytes().all(|byte| byte.is_ascii_digit());
    is_valid
        .then_some(identifier)
        .ok_or(ContractError::Unreachable("an identifier"))
}

fn encoded_query(query: &str) -> Result<String, ContractError> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Err(ContractError::Unreachable("an empty query"));
    }
    Ok(form_urlencoded::byte_serialize(trimmed.as_bytes()).collect())
}

#[cfg(test)]
mod tests {
    use basalt_model::PostIdentifier;

    use super::*;

    fn path(surface: &Surface) -> String {
        match navigation(surface).expect("the surface is reachable") {
            Navigation::Path { path } => path,
            Navigation::Tab { .. } => panic!("expected a path"),
        }
    }

    fn profile(handle: &str) -> Surface {
        Surface::Profile {
            handle: String::from(handle),
            tab: ProfileTab::Replies,
        }
    }

    #[test]
    fn home_tabs_are_chosen_by_their_position() {
        let tab = |tab| navigation(&Surface::Home { tab }).expect("home is reachable");
        assert_eq!(tab(HomeTab::ForYou), Navigation::Tab { index: 0 });
        assert_eq!(tab(HomeTab::Following), Navigation::Tab { index: 1 });
    }

    #[test]
    fn a_valid_handle_becomes_the_profile_path_of_its_tab() {
        assert_eq!(path(&profile("reader_01")), "/reader_01/with_replies");
    }

    #[test]
    fn a_bad_handle_is_rejected() {
        for handle in ["", "a/b", "name\"", "sixteen_letters_", "café", "../home"] {
            assert!(
                navigation(&profile(handle)).is_err(),
                "{handle} was accepted"
            );
        }
    }

    #[test]
    fn the_lists_paths_are_the_management_page_and_a_named_list() {
        assert_eq!(path(&Surface::Lists), "/i/lists");
        assert_eq!(
            path(&Surface::List {
                identifier: String::from("1960000000000000004")
            }),
            "/i/lists/1960000000000000004"
        );
    }

    #[test]
    fn the_local_history_has_no_place_in_the_site() {
        assert!(navigation(&Surface::History).is_err());
    }

    #[test]
    fn identifiers_must_be_numbers() {
        let post = |identifier: &str| Surface::Post {
            identifier: PostIdentifier(String::from(identifier)),
        };
        assert_eq!(
            path(&post("1900000000000000001")),
            "/i/web/status/1900000000000000001"
        );
        assert!(navigation(&post("19x")).is_err());
        assert!(
            navigation(&Surface::List {
                identifier: String::from("1/2")
            })
            .is_err()
        );
        assert!(
            navigation(&Surface::List {
                identifier: String::new()
            })
            .is_err()
        );
    }

    #[test]
    fn a_query_is_url_encoded_and_carries_its_tab() {
        let search = Surface::Search {
            query: String::from(" calm \"</script>&f=x "),
            tab: SearchTab::Latest,
        };
        assert_eq!(
            path(&search),
            "/search?q=calm+%22%3C%2Fscript%3E%26f%3Dx&src=typed_query&f=live"
        );
        assert!(
            navigation(&Surface::Search {
                query: String::from("  "),
                tab: SearchTab::Top
            })
            .is_err()
        );
    }

    #[test]
    fn the_navigation_is_json_encoded_as_one_parameter() {
        let encoded = serde_json::to_string(&navigation(&Surface::Bookmarks).expect("reachable"))
            .expect("the navigation is encoded");
        assert_eq!(encoded, r#"{"kind":"path","path":"/i/bookmarks"}"#);
        let tab = serde_json::to_string(&Navigation::Tab { index: 1 }).expect("encoded");
        assert_eq!(tab, r#"{"kind":"tab","index":1}"#);
    }
}
