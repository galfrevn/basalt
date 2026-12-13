use basalt_model::{Counts, Fragment, Media, Post};
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ExportFormat {
    Markdown,
    Json,
}

#[derive(Serialize)]
struct ExportAuthor<'a> {
    name: &'a str,
    handle: &'a str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ExportPost<'a> {
    identifier: &'a str,
    author: ExportAuthor<'a>,
    text: String,
    created_at: &'a str,
    counts: Counts,
    media_urls: Vec<&'a str>,
    links: Vec<&'a str>,
    quoted_identifier: Option<&'a str>,
}

fn media_source(media: &Media) -> &str {
    match media {
        Media::Photo(photo) => &photo.source,
        Media::Video(video) => &video.source,
    }
}

fn label(fragment: &Fragment) -> String {
    match fragment {
        Fragment::Text { text } | Fragment::Code { text } | Fragment::CodeBlock { text, .. } => {
            text.clone()
        }
        Fragment::Link { label, .. } => label.clone(),
        Fragment::Mention { handle, .. } => format!("@{}", handle.trim_start_matches('@')),
        Fragment::Tag { label, .. } => format!("#{}", label.trim_start_matches('#')),
    }
}

fn destination(target: &str) -> String {
    let mut depth = 0_usize;
    for character in target.chars() {
        match character {
            '(' => depth += 1,
            ')' if depth == 0 => return format!("<{target}>"),
            ')' => depth -= 1,
            _ => {}
        }
    }
    if depth == 0 {
        target.to_string()
    } else {
        format!("<{target}>")
    }
}

fn markdown(post: &Post) -> String {
    let mut output = format!(
        "{} (@{}) · {}\n\n",
        post.author.name, post.author.handle, post.created_at
    );
    for fragment in &post.text {
        match fragment {
            Fragment::Text { text } => output.push_str(text),
            Fragment::Code { text } => output.push_str(&format!("`{text}`")),
            Fragment::CodeBlock { language, text } => {
                if !output.ends_with('\n') {
                    output.push('\n');
                }
                output.push_str(&format!(
                    "```{}\n{}{}```",
                    language.as_deref().unwrap_or(""),
                    text,
                    if text.ends_with('\n') { "" } else { "\n" }
                ));
                output.push('\n');
            }
            Fragment::Link { target, .. }
            | Fragment::Mention { target, .. }
            | Fragment::Tag { target, .. } => {
                let label = label(fragment)
                    .replace('\\', "\\\\")
                    .replace('[', "\\[")
                    .replace(']', "\\]");
                output.push_str(&format!("[{label}]({})", destination(target)))
            }
        }
    }
    for media in &post.media {
        match media {
            Media::Photo(photo) => {
                output.push_str(&format!("\n\n![]({})", destination(&photo.source)))
            }
            Media::Video(video) => output.push_str(&format!("\n\nVideo: <{}>", video.source)),
        }
    }
    if let Some(quote) = &post.quote {
        output.push_str("\n\n");
        output.push_str(
            &markdown(quote)
                .lines()
                .map(|line| format!("> {line}"))
                .collect::<Vec<_>>()
                .join("\n"),
        );
    }
    output.push_str(&format!("\n\n{}", post.permalink));
    output
}

pub fn export_post(post: &Post) -> impl Serialize + '_ {
    ExportPost {
        identifier: &post.identifier.0,
        author: ExportAuthor {
            name: &post.author.name,
            handle: &post.author.handle,
        },
        text: post.text.iter().map(label).collect(),
        created_at: &post.created_at,
        counts: post.counts,
        media_urls: post.media.iter().map(media_source).collect(),
        links: post
            .text
            .iter()
            .filter_map(|fragment| match fragment {
                Fragment::Link { target, .. }
                | Fragment::Mention { target, .. }
                | Fragment::Tag { target, .. } => Some(target.as_str()),
                _ => None,
            })
            .collect(),
        quoted_identifier: post.quote.as_ref().map(|quote| quote.identifier.0.as_str()),
    }
}

fn json(post: &Post) -> Result<String, serde_json::Error> {
    serde_json::to_string_pretty(&export_post(post))
}

pub(crate) fn json_array(posts: &[&Post]) -> Result<String, serde_json::Error> {
    serde_json::to_string_pretty(
        &posts
            .iter()
            .map(|post| export_post(post))
            .collect::<Vec<_>>(),
    )
}

fn conversation(posts: &[&Post]) -> String {
    posts
        .iter()
        .map(|post| markdown(post))
        .collect::<Vec<_>>()
        .join("\n\n---\n\n")
}

pub(crate) fn render(posts: &[&Post], format: ExportFormat) -> Result<String, serde_json::Error> {
    match format {
        ExportFormat::Markdown => Ok(conversation(posts)),
        ExportFormat::Json if posts.len() == 1 => json(posts[0]),
        ExportFormat::Json => json_array(posts),
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        Author, AuthorIdentifier, Counts, Fragment, Media, Photo, Post, PostIdentifier, Video,
    };

    fn post() -> Post {
        Post {
            identifier: PostIdentifier("42".into()),
            author: Author {
                identifier: AuthorIdentifier("a".into()),
                name: "Reader".into(),
                handle: "reader".into(),
                avatar: None,
                is_verified: false,
                joined_at: None,
            },
            created_at: "2026-01-01T00:00:00Z".into(),
            text: vec![
                Fragment::Text {
                    text: "Read ".into(),
                },
                Fragment::Link {
                    label: "example".into(),
                    target: "https://example.test".into(),
                },
                Fragment::Code { text: "x".into() },
                Fragment::CodeBlock {
                    language: Some("rust".into()),
                    text: "hello\n".into(),
                },
            ],
            media: vec![Media::Photo(Photo {
                source: "https://example.test/image".into(),
                original: "https://example.test/image?name=orig".into(),
                width: 1,
                height: 1,
                description: None,
            })],
            preview: None,
            counts: Counts::default(),
            is_liked: false,
            is_reposted: false,
            is_bookmarked: false,
            quote: None,
            is_quote_unavailable: false,
            poll: None,
            language: None,
            is_sensitive: false,
            permalink: "https://example.test/post/42".into(),
        }
    }

    #[test]
    fn markdown_preserves_links_code_media_and_post_address() {
        let output = super::markdown(&post());
        assert!(output.contains("Reader (@reader)"));
        assert!(output.contains("2026-01-01T00:00:00Z"));
        assert!(output.contains("[example](https://example.test)`x`"));
        assert!(output.contains("\n```rust\nhello\n```\n"));
        assert!(output.contains("![](https://example.test/image)"));
        assert!(output.contains("https://example.test/post/42"));
    }

    #[test]
    fn markdown_escapes_link_labels_and_wraps_unmatched_parentheses() {
        let mut post = post();
        post.text = vec![
            Fragment::Link {
                label: "a [label]".into(),
                target: "https://example.test/a(b".into(),
            },
            Fragment::Link {
                label: "balanced".into(),
                target: "https://example.test/a(b)".into(),
            },
            Fragment::Link {
                label: "closing".into(),
                target: "https://example.test/a)b(".into(),
            },
        ];
        let output = super::markdown(&post);
        assert!(output.contains("[a \\[label\\]](<https://example.test/a(b>)"));
        assert!(output.contains("[balanced](https://example.test/a(b))"));
        assert!(output.contains("[closing](<https://example.test/a)b(>)"));
    }

    #[test]
    fn markdown_exports_a_video_as_a_link_not_an_image() {
        let mut post = post();
        post.media = vec![Media::Video(Video {
            source: "https://example.test/video".into(),
            variants: vec!["https://example.test/video".into()],
            poster: "https://example.test/poster".into(),
            duration_seconds: None,
            width: 1,
            height: 1,
            is_looping: false,
        })];
        let output = super::markdown(&post);
        assert!(output.contains("Video: <https://example.test/video>"));
        assert!(!output.contains("![](https://example.test/video)"));
    }

    #[test]
    fn json_has_the_documented_stable_shape() {
        let output = super::json(&post()).unwrap();
        assert!(output.contains("\"identifier\": \"42\""));
        assert!(output.contains("\"handle\": \"reader\""));
        assert!(output.contains("\"createdAt\": \"2026-01-01T00:00:00Z\""));
        assert!(output.contains("\"text\": \"Read examplexhello\\n\""));
        assert!(output.contains("\"mediaUrls\": [\n    \"https://example.test/image\""));
        assert!(output.contains("\"links\": [\n    \"https://example.test\""));
        assert!(output.contains("\"quotedIdentifier\": null"));
        assert!(output.contains("\"likes\": 0"));
    }

    #[test]
    fn a_quoted_post_is_rendered_as_a_blockquote() {
        let mut outer = post();
        outer.quote = Some(Box::new(post()));
        let output = super::markdown(&outer);
        assert!(output.contains("> Reader (@reader)"));
        assert!(output.contains("> Read "));
    }

    #[test]
    fn json_keeps_the_quoted_post_identifier() {
        let mut outer = post();
        outer.quote = Some(Box::new(post()));
        assert!(
            super::json(&outer)
                .unwrap()
                .contains("\"quotedIdentifier\": \"42\"")
        );
    }

    #[test]
    fn a_conversation_keeps_the_posts_in_reading_order() {
        let first = post();
        let mut second = post();
        second.identifier = PostIdentifier("43".into());
        second.author.name = "Next".into();
        let output = super::conversation(&[&first, &second]);
        assert!(output.find("Reader (@reader)").unwrap() < output.find("Next (@reader)").unwrap());
    }
}
