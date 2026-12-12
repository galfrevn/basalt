use basalt_model::{Fragment, PostEntry};

pub struct Words(String);

pub fn visible(fragment: &Fragment) -> &str {
    match fragment {
        Fragment::Text { text } | Fragment::Code { text } | Fragment::CodeBlock { text, .. } => {
            text.as_str()
        }
        Fragment::Link { label, .. } | Fragment::Tag { label, .. } => label.as_str(),
        Fragment::Mention { handle, .. } => handle.as_str(),
    }
}

impl Words {
    pub fn of(entry: &PostEntry) -> Self {
        let joined = entry
            .post
            .text
            .iter()
            .map(visible)
            .collect::<Vec<_>>()
            .join(" ");
        Self::normalize(&joined)
    }

    pub fn normalize(text: &str) -> Self {
        let words = text
            .split(|character: char| !character.is_alphanumeric())
            .filter(|word| !word.is_empty())
            .map(str::to_lowercase)
            .collect::<Vec<_>>();
        Self(format!(" {} ", words.join(" ")))
    }

    pub fn contains(&self, phrase: &str) -> bool {
        let phrase = Self::normalize(phrase);
        !phrase.0.trim().is_empty() && self.0.contains(&phrase.0)
    }
}
