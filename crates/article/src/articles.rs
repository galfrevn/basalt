use std::sync::{Arc, Mutex, MutexGuard};

use basalt_model::Article;

use crate::ArticleError;
use crate::address::Address;
use crate::extract::extract;
use crate::fetch::fetch;
use crate::markdown::markdown;
use crate::network::Network;
use crate::recent::Recent;
use crate::web::Web;

const REMEMBERED: usize = 16;

pub struct Articles {
    network: Box<dyn Network>,
    recent: Mutex<Recent>,
}

impl Default for Articles {
    fn default() -> Self {
        Self::with_network(Web::default())
    }
}

impl Articles {
    fn with_network(network: impl Network + 'static) -> Self {
        Self {
            network: Box::new(network),
            recent: Mutex::new(Recent::new(REMEMBERED)),
        }
    }

    pub fn read(&self, address: &str) -> Result<Arc<Article>, ArticleError> {
        let address = Address::parse(address)?;
        if let Some(article) = self.recent().get(address.as_str()) {
            return Ok(article);
        }
        let key = address.as_str().to_string();
        let article = Arc::new(extract(&fetch(self.network.as_ref(), address)?)?);
        self.recent().put(key, Arc::clone(&article));
        Ok(article)
    }

    pub fn markdown(&self, address: &str) -> Result<String, ArticleError> {
        self.read(address).map(|article| markdown(&article))
    }

    fn recent(&self) -> MutexGuard<'_, Recent> {
        self.recent
            .lock()
            .unwrap_or_else(|failure| failure.into_inner())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::fetch::tests::{Canned, Double};

    const ESSAY: &str = include_str!("../../../fixtures/article/essay.html");

    fn essays(count: usize) -> Double {
        Double::with((0..count).map(|position| {
            let address = format!("https://example.com/{position}");
            (address, Canned::Page(ESSAY))
        }))
    }

    #[test]
    fn reading_the_same_link_twice_fetches_it_once() {
        let network = essays(1);
        let requested = Arc::clone(&network.requested);
        let articles = Articles::with_network(network);
        let first = articles.read("https://example.com/0").unwrap();
        let second = articles.read("https://example.com/0#comments").unwrap();
        assert_eq!(first, second);
        assert_eq!(
            articles.markdown("https://example.com/0").unwrap(),
            markdown(&first)
        );
        assert_eq!(requested.lock().unwrap().len(), 1);
    }

    #[test]
    fn the_least_recently_read_article_is_forgotten_first() {
        let network = essays(REMEMBERED + 1);
        let requested = Arc::clone(&network.requested);
        let articles = Articles::with_network(network);
        let read = |position: usize| {
            articles
                .read(&format!("https://example.com/{position}"))
                .unwrap()
        };
        let requests = || requested.lock().unwrap().len();
        for position in 0..REMEMBERED {
            read(position);
        }
        read(0);
        read(REMEMBERED);
        assert_eq!(requests(), REMEMBERED + 1);
        read(0);
        assert_eq!(requests(), REMEMBERED + 1);
        read(1);
        assert_eq!(requests(), REMEMBERED + 2);
    }

    #[test]
    fn a_link_that_is_not_on_the_public_web_is_never_fetched() {
        let network = essays(0);
        let requested = Arc::clone(&network.requested);
        let articles = Articles::with_network(network);
        assert_eq!(
            articles.read("http://localhost:4747/").unwrap_err(),
            ArticleError::UnsupportedAddress
        );
        assert!(requested.lock().unwrap().is_empty());
    }
}
