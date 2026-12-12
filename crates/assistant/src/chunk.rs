use serde::Deserialize;
use serde::de::IgnoredAny;

#[derive(Debug, Deserialize)]
pub struct Chunk {
    #[serde(default)]
    pub choices: Vec<Choice>,
    #[serde(default)]
    pub usage: Option<Usage>,
    #[serde(default)]
    pub error: Option<IgnoredAny>,
}

#[derive(Debug, Deserialize)]
pub struct Choice {
    #[serde(default)]
    pub delta: Delta,
}

#[derive(Debug, Default, Deserialize)]
pub struct Delta {
    #[serde(default)]
    pub content: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
pub struct Usage {
    pub prompt_tokens: u64,
    pub completion_tokens: u64,
}

impl Chunk {
    pub fn text(&self) -> String {
        self.choices
            .iter()
            .filter_map(|choice| choice.delta.content.as_deref())
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::{Chunk, Usage};

    #[test]
    fn a_chunk_carries_its_text_and_the_final_token_counts() {
        let chunk: Chunk = serde_json::from_str(
            r#"{"id":"1","choices":[{"index":0,"delta":{"role":"assistant","content":"Hel"}}]}"#,
        )
        .unwrap();
        assert_eq!(chunk.text(), "Hel");
        let last: Chunk = serde_json::from_str(
            r#"{"choices":[],"usage":{"prompt_tokens":12,"completion_tokens":30,"total_tokens":42}}"#,
        )
        .unwrap();
        assert_eq!(last.text(), "");
        assert_eq!(
            last.usage,
            Some(Usage {
                prompt_tokens: 12,
                completion_tokens: 30
            })
        );
    }

    #[test]
    fn an_error_in_the_stream_is_recognized() {
        let chunk: Chunk =
            serde_json::from_str(r#"{"error":{"code":502,"message":"upstream failed"}}"#).unwrap();
        assert!(chunk.error.is_some());
    }
}
