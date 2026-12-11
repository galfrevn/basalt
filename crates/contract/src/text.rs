use basalt_model::Fragment;

use crate::wire::tweet::WireEntities;

const ORIGIN: &str = "https://x.com";

struct Span {
    start: usize,
    end: usize,
    fragment: Option<Fragment>,
}

impl Span {
    fn new(indices: [u32; 2], fragment: Option<Fragment>) -> Self {
        Self {
            start: indices[0] as usize,
            end: indices[1] as usize,
            fragment,
        }
    }
}

pub(crate) fn fragments(
    text: &str,
    entities: Option<&WireEntities>,
    range: Option<[u32; 2]>,
) -> Vec<Fragment> {
    let characters: Vec<char> = text.chars().collect();
    let (visible_start, visible_end) = visible(range, characters.len());
    let mut spans = entities.map(spans).unwrap_or_default();
    spans.retain(|span| {
        span.start >= visible_start && span.end <= visible_end && span.start < span.end
    });
    spans.sort_by_key(|span| span.start);
    let mut fragments = Vec::new();
    let mut position = visible_start;
    for span in spans {
        if span.start < position {
            continue;
        }
        push_text(&mut fragments, &characters[position..span.start]);
        fragments.extend(span.fragment);
        position = span.end;
    }
    push_text(&mut fragments, &characters[position..visible_end]);
    trim(&mut fragments);
    fragments
}

fn visible(range: Option<[u32; 2]>, length: usize) -> (usize, usize) {
    match range {
        Some([start, end]) => {
            let end = (end as usize).min(length);
            ((start as usize).min(end), end)
        }
        None => (0, length),
    }
}

fn spans(entities: &WireEntities) -> Vec<Span> {
    let links = entities.urls.iter().map(|link| {
        Span::new(
            link.indices,
            Some(Fragment::Link {
                label: link.display_url.clone(),
                target: link.expanded_url.clone(),
            }),
        )
    });
    let mentions = entities.user_mentions.iter().map(|mention| {
        Span::new(
            mention.indices,
            Some(Fragment::Mention {
                handle: mention.screen_name.clone(),
                target: format!("{ORIGIN}/{}", mention.screen_name),
            }),
        )
    });
    let tags = entities.hashtags.iter().map(|tag| {
        Span::new(
            tag.indices,
            Some(Fragment::Tag {
                label: tag.text.clone(),
                target: format!("{ORIGIN}/hashtag/{}", tag.text),
            }),
        )
    });
    let media = entities
        .media
        .iter()
        .map(|reference| Span::new(reference.indices, None));
    links.chain(mentions).chain(tags).chain(media).collect()
}

fn push_text(fragments: &mut Vec<Fragment>, characters: &[char]) {
    if characters.is_empty() {
        return;
    }
    let text = decode(&characters.iter().collect::<String>());
    match fragments.last_mut() {
        Some(Fragment::Text { text: previous }) => previous.push_str(&text),
        _ => fragments.push(Fragment::Text { text }),
    }
}

fn decode(text: &str) -> String {
    text.replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&")
}

fn trim(fragments: &mut Vec<Fragment>) {
    if let Some(Fragment::Text { text }) = fragments.first_mut() {
        *text = text.trim_start().to_string();
        if text.is_empty() {
            fragments.remove(0);
        }
    }
    if let Some(Fragment::Text { text }) = fragments.last_mut() {
        *text = text.trim_end().to_string();
        if text.is_empty() {
            fragments.pop();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::wire::tweet::{WireHashtag, WireMediaRef, WireMention, WireUrl};

    fn indices(text: &str, needle: &str) -> [u32; 2] {
        let byte_start = text.find(needle).expect("the needle is in the text");
        let start = text[..byte_start].chars().count() as u32;
        [start, start + needle.chars().count() as u32]
    }

    fn link(text: &str, short: &str, display: &str) -> WireUrl {
        WireUrl {
            expanded_url: format!("https://{display}"),
            display_url: String::from(display),
            indices: indices(text, short),
        }
    }

    fn plain(text: &str) -> Fragment {
        Fragment::Text {
            text: String::from(text),
        }
    }

    #[test]
    fn spaces_around_links_mentions_and_tags_survive() {
        let text = "Hi! https://t.co/abc @person and #rust end";
        let entities = WireEntities {
            urls: vec![link(text, "https://t.co/abc", "example.com")],
            user_mentions: vec![WireMention {
                screen_name: String::from("person"),
                indices: indices(text, "@person"),
            }],
            hashtags: vec![WireHashtag {
                text: String::from("rust"),
                indices: indices(text, "#rust"),
            }],
            media: Vec::new(),
        };
        assert_eq!(
            fragments(text, Some(&entities), None),
            vec![
                plain("Hi! "),
                Fragment::Link {
                    label: String::from("example.com"),
                    target: String::from("https://example.com"),
                },
                plain(" "),
                Fragment::Mention {
                    handle: String::from("person"),
                    target: String::from("https://x.com/person"),
                },
                plain(" and "),
                Fragment::Tag {
                    label: String::from("rust"),
                    target: String::from("https://x.com/hashtag/rust"),
                },
                plain(" end"),
            ]
        );
    }

    #[test]
    fn the_media_address_is_removed_and_later_entities_keep_their_place() {
        let text = "Look https://t.co/media then https://t.co/link";
        let entities = WireEntities {
            urls: vec![link(text, "https://t.co/link", "example.com")],
            user_mentions: Vec::new(),
            hashtags: Vec::new(),
            media: vec![WireMediaRef {
                indices: indices(text, "https://t.co/media"),
            }],
        };
        assert_eq!(
            fragments(text, Some(&entities), None),
            vec![
                plain("Look  then "),
                Fragment::Link {
                    label: String::from("example.com"),
                    target: String::from("https://example.com"),
                },
            ]
        );
    }

    #[test]
    fn the_display_range_counts_characters_and_drops_what_lies_outside() {
        let text = "@reply café ☕ done https://t.co/media";
        let start = indices(text, "café")[0];
        let end = indices(text, "done")[1];
        let entities = WireEntities {
            urls: Vec::new(),
            user_mentions: vec![WireMention {
                screen_name: String::from("reply"),
                indices: indices(text, "@reply"),
            }],
            hashtags: Vec::new(),
            media: Vec::new(),
        };
        assert_eq!(
            fragments(text, Some(&entities), Some([start, end])),
            vec![plain("café ☕ done")]
        );
    }

    #[test]
    fn a_range_past_the_end_is_clamped() {
        assert_eq!(
            fragments("short", None, Some([0, 400])),
            vec![plain("short")]
        );
    }

    #[test]
    fn escaped_characters_are_decoded_once() {
        assert_eq!(
            fragments("a &amp;lt; b &amp; c &gt; d", None, None),
            vec![plain("a &lt; b & c > d")]
        );
    }

    #[test]
    fn only_the_whole_text_is_trimmed() {
        assert_eq!(
            fragments("  plain text  ", None, None),
            vec![plain("plain text")]
        );
    }
}
