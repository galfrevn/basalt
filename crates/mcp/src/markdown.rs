use crate::post::Post;
use crate::summary::Summary;

pub fn posts(posts: &[Post]) -> String {
    posts.iter().map(post).collect::<Vec<_>>().join("\n\n")
}

pub fn post(post: &Post) -> String {
    let mut lines = vec![format!(
        "[{}] {} (@{}) · {}",
        post.identifier.0, post.author.name, post.author.handle, post.created_at
    )];
    if !post.text.is_empty() {
        lines.push(post.text.clone());
    }
    if !post.links.is_empty() {
        lines.push(format!("Links: {}", post.links.join(" ")));
    }
    if !post.media_urls.is_empty() {
        lines.push(format!("Media: {}", post.media_urls.join(" ")));
    }
    if let Some(quoted) = &post.quoted_identifier {
        lines.push(format!("Quotes [{}]", quoted.0));
    }
    let counts = post.counts;
    let mut tally = format!(
        "replies {} · reposts {} · quotes {} · likes {} · bookmarks {}",
        counts.replies, counts.reposts, counts.quotes, counts.likes, counts.bookmarks
    );
    if let Some(views) = counts.views {
        tally.push_str(&format!(" · views {views}"));
    }
    lines.push(tally);
    lines.join("\n")
}

pub fn surfaces(summaries: &[Summary], now: u64) -> String {
    if summaries.is_empty() {
        return String::from("No feed is cached yet. Open a feed in Basalt first.");
    }
    let mut lines = vec![String::from("Cached feeds:")];
    lines.extend(summaries.iter().map(|summary| {
        format!(
            "- {}: {} posts, updated {} min ago",
            summary.surface.name(),
            summary.count,
            now.saturating_sub(summary.updated_at) / 60
        )
    }));
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use basalt_model::{Counts, PostIdentifier};

    use crate::post::{Author, Post};

    #[test]
    fn a_post_lists_its_links_media_quote_and_counts_after_its_text() {
        let post = Post {
            identifier: PostIdentifier("42".into()),
            author: Author {
                name: "Reader".into(),
                handle: "reader".into(),
            },
            text: "Read this\nand that".into(),
            created_at: "2026-01-01T00:00:00Z".into(),
            counts: Counts {
                replies: 1,
                reposts: 2,
                quotes: 3,
                likes: 4,
                bookmarks: 5,
                views: Some(6),
            },
            media_urls: vec!["https://media.test/a.jpg".into()],
            links: vec![
                "https://example.test".into(),
                "https://example.test/b".into(),
            ],
            quoted_identifier: Some(PostIdentifier("7".into())),
        };
        assert_eq!(
            super::post(&post),
            "[42] Reader (@reader) · 2026-01-01T00:00:00Z\n\
             Read this\nand that\n\
             Links: https://example.test https://example.test/b\n\
             Media: https://media.test/a.jpg\n\
             Quotes [7]\n\
             replies 1 · reposts 2 · quotes 3 · likes 4 · bookmarks 5 · views 6"
        );
    }
}
