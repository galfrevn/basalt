use std::collections::{HashMap, HashSet};

use basalt_model::{AuthorIdentifier, Counts, Post};

#[derive(Default)]
struct Totals {
    activity: u64,
    discussion: u64,
    posts: u32,
}

pub struct Usual<'a> {
    authors: HashMap<&'a AuthorIdentifier, Totals>,
}

impl<'a> Usual<'a> {
    pub fn of(posts: impl IntoIterator<Item = &'a Post>) -> Self {
        let mut counted = HashSet::new();
        let mut authors: HashMap<&AuthorIdentifier, Totals> = HashMap::new();
        for post in posts {
            if !counted.insert(&post.identifier) {
                continue;
            }
            let totals = authors.entry(&post.author.identifier).or_default();
            totals.activity += activity(&post.counts);
            totals.discussion += discussion(&post.counts);
            totals.posts += 1;
        }
        Self { authors }
    }

    pub fn activity(&self, author: &AuthorIdentifier) -> f64 {
        self.mean(author, |totals| totals.activity)
    }

    pub fn discussion(&self, author: &AuthorIdentifier) -> f64 {
        self.mean(author, |totals| totals.discussion)
    }

    fn mean(&self, author: &AuthorIdentifier, total: impl Fn(&Totals) -> u64) -> f64 {
        self.authors
            .get(author)
            .filter(|totals| totals.posts > 0)
            .map_or(0.0, |totals| total(totals) as f64 / f64::from(totals.posts))
    }
}

pub fn activity(counts: &Counts) -> u64 {
    u64::from(counts.replies)
        + u64::from(counts.reposts)
        + u64::from(counts.quotes)
        + u64::from(counts.likes)
        + u64::from(counts.bookmarks)
}

pub fn discussion(counts: &Counts) -> u64 {
    u64::from(counts.replies) + u64::from(counts.quotes)
}
