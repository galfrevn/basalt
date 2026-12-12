use serde::Deserialize;

use crate::post::Post;

#[derive(Clone, Debug, Deserialize)]
#[serde(try_from = "String")]
pub struct Query {
    text: String,
    terms: Vec<String>,
}

impl Query {
    pub fn text(&self) -> &str {
        &self.text
    }

    pub fn matches(&self, post: &Post) -> bool {
        let searchable = format!(
            "{}\n{}\n@{}",
            post.text, post.author.name, post.author.handle
        )
        .to_lowercase();
        self.terms.iter().all(|term| searchable.contains(term))
    }
}

impl TryFrom<String> for Query {
    type Error = &'static str;

    fn try_from(text: String) -> Result<Self, Self::Error> {
        let terms = text
            .split_whitespace()
            .map(str::to_lowercase)
            .collect::<Vec<_>>();
        if terms.is_empty() {
            Err("text needs at least one word")
        } else {
            Ok(Self { text, terms })
        }
    }
}
