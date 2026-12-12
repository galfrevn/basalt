use std::collections::VecDeque;
use std::sync::Arc;

use basalt_model::Article;

pub struct Recent {
    capacity: usize,
    entries: VecDeque<(String, Arc<Article>)>,
}

impl Recent {
    pub fn new(capacity: usize) -> Self {
        Self {
            capacity,
            entries: VecDeque::with_capacity(capacity),
        }
    }

    pub fn get(&mut self, address: &str) -> Option<Arc<Article>> {
        let position = self.entries.iter().position(|(key, _)| key == address)?;
        let entry = self.entries.remove(position)?;
        let article = Arc::clone(&entry.1);
        self.entries.push_front(entry);
        Some(article)
    }

    pub fn put(&mut self, address: String, article: Arc<Article>) {
        self.entries.retain(|(key, _)| *key != address);
        self.entries.push_front((address, article));
        self.entries.truncate(self.capacity);
    }
}
