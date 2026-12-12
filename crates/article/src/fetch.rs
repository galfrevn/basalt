use std::io::Read;

use crate::ArticleError;
use crate::address::Address;
use crate::network::Network;

pub const MAXIMUM_MEGABYTES: u64 = 5;
const MAXIMUM_BYTES: u64 = MAXIMUM_MEGABYTES * 1024 * 1024;
const MAXIMUM_REDIRECTS: usize = 5;

pub struct Page {
    pub address: Address,
    pub html: String,
}

pub fn fetch(network: &dyn Network, address: Address) -> Result<Page, ArticleError> {
    let mut current = address;
    for _ in 0..=MAXIMUM_REDIRECTS {
        let reply = network.get(&current)?;
        if (300..400).contains(&reply.status) {
            let location = reply.location.ok_or(ArticleError::Unreachable)?;
            current = current.follow(&location)?;
            continue;
        }
        if !(200..300).contains(&reply.status) {
            return Err(ArticleError::Status(reply.status));
        }
        if !is_html(reply.content_type.as_deref()) {
            return Err(ArticleError::NotHtml);
        }
        let html = read_limited(reply.body)?;
        return Ok(Page {
            address: current,
            html,
        });
    }
    Err(ArticleError::TooManyRedirects)
}

fn is_html(content_type: Option<&str>) -> bool {
    content_type.is_none_or(|value| {
        let essence = value.split(';').next().unwrap_or_default().trim();
        essence.eq_ignore_ascii_case("text/html")
            || essence.eq_ignore_ascii_case("application/xhtml+xml")
    })
}

fn read_limited(body: impl Read) -> Result<String, ArticleError> {
    let mut bytes = Vec::new();
    body.take(MAXIMUM_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| ArticleError::Unreachable)?;
    if bytes.len() as u64 > MAXIMUM_BYTES {
        return Err(ArticleError::TooLarge);
    }
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

#[cfg(test)]
pub(crate) mod tests {
    use std::collections::HashMap;
    use std::io::{Cursor, repeat};
    use std::sync::{Arc, Mutex};

    use super::*;
    use crate::reply::Reply;

    pub enum Canned {
        Page(&'static str),
        Redirect(&'static str),
        Endless,
        Status(u16),
        Typed(&'static str),
    }

    #[derive(Default)]
    pub struct Double {
        pub pages: HashMap<String, Canned>,
        pub requested: Arc<Mutex<Vec<String>>>,
    }

    impl Double {
        pub fn with<Key: Into<String>>(pages: impl IntoIterator<Item = (Key, Canned)>) -> Self {
            Self {
                pages: pages
                    .into_iter()
                    .map(|(address, canned)| (address.into(), canned))
                    .collect(),
                requested: Arc::default(),
            }
        }

        pub fn requests(&self) -> Vec<String> {
            self.requested.lock().unwrap().clone()
        }
    }

    impl Network for Double {
        fn get(&self, address: &Address) -> Result<Reply, ArticleError> {
            self.requested
                .lock()
                .unwrap()
                .push(address.as_str().to_string());
            let reply =
                |status, location: Option<&str>, content_type, body: Box<dyn Read + Send>| {
                    Ok(Reply {
                        status,
                        location: location.map(String::from),
                        content_type: Some(String::from(content_type)),
                        body,
                    })
                };
            match self.pages.get(address.as_str()) {
                Some(Canned::Page(html)) => reply(
                    200,
                    None,
                    "text/html; charset=utf-8",
                    Box::new(Cursor::new(html.as_bytes())),
                ),
                Some(Canned::Redirect(location)) => {
                    reply(301, Some(location), "text/html", Box::new(Cursor::new([])))
                }
                Some(Canned::Endless) => reply(200, None, "text/html", Box::new(repeat(b'a'))),
                Some(Canned::Status(status)) => {
                    reply(*status, None, "text/html", Box::new(Cursor::new([])))
                }
                Some(Canned::Typed(content_type)) => {
                    reply(200, None, content_type, Box::new(Cursor::new([])))
                }
                None => Err(ArticleError::Unreachable),
            }
        }
    }

    fn address(text: &str) -> Address {
        Address::parse(text).unwrap()
    }

    #[test]
    fn a_page_is_read_from_the_final_address_after_redirects() {
        let network = Double::with([
            ("https://short.example/a", Canned::Redirect("/b")),
            (
                "https://short.example/b",
                Canned::Redirect("https://news.example.com/story"),
            ),
            (
                "https://news.example.com/story",
                Canned::Page("<p>Story</p>"),
            ),
        ]);
        let page = fetch(&network, address("https://short.example/a")).unwrap();
        assert_eq!(page.address.as_str(), "https://news.example.com/story");
        assert_eq!(page.html, "<p>Story</p>");
        assert_eq!(network.requests().len(), 3);
    }

    #[test]
    fn a_redirect_to_another_scheme_is_refused_without_following_it() {
        let network = Double::with([
            (
                "https://short.example/a",
                Canned::Redirect("javascript:alert(1)"),
            ),
            (
                "https://short.example/b",
                Canned::Redirect("file:///etc/passwd"),
            ),
            (
                "https://short.example/c",
                Canned::Redirect("http://127.0.0.1:4747/"),
            ),
        ]);
        for start in [
            "https://short.example/a",
            "https://short.example/b",
            "https://short.example/c",
        ] {
            assert!(matches!(
                fetch(&network, address(start)),
                Err(ArticleError::UnsupportedAddress)
            ));
        }
        assert_eq!(network.requests().len(), 3);
    }

    #[test]
    fn a_redirect_loop_stops_after_a_few_hops() {
        let network = Double::with([
            ("https://loop.example/a", Canned::Redirect("/b")),
            ("https://loop.example/b", Canned::Redirect("/a")),
        ]);
        assert!(matches!(
            fetch(&network, address("https://loop.example/a")),
            Err(ArticleError::TooManyRedirects)
        ));
        assert_eq!(network.requests().len(), MAXIMUM_REDIRECTS + 1);
    }

    #[test]
    fn a_page_over_the_size_cap_is_refused_without_reading_it_all() {
        let network = Double::with([("https://big.example/", Canned::Endless)]);
        assert!(matches!(
            fetch(&network, address("https://big.example/")),
            Err(ArticleError::TooLarge)
        ));
    }

    #[test]
    fn a_page_at_the_size_cap_is_read() {
        let body = "a".repeat(MAXIMUM_BYTES as usize);
        assert_eq!(read_limited(body.as_bytes()).unwrap().len(), body.len());
    }

    #[test]
    fn an_error_status_or_a_file_that_is_not_a_page_is_refused() {
        let network = Double::with([
            ("https://gone.example/", Canned::Status(404)),
            ("https://file.example/", Canned::Typed("application/pdf")),
            (
                "https://page.example/",
                Canned::Typed("TEXT/HTML; charset=utf-8"),
            ),
        ]);
        assert!(matches!(
            fetch(&network, address("https://gone.example/")),
            Err(ArticleError::Status(404))
        ));
        assert!(matches!(
            fetch(&network, address("https://file.example/")),
            Err(ArticleError::NotHtml)
        ));
        assert!(fetch(&network, address("https://page.example/")).is_ok());
    }
}
