use basalt_model::Fragment;

use crate::entities::Entities;

pub(crate) const ORIGIN: &str = "https://x.com";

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

pub(crate) fn fragments(text: &str, entities: &Entities, range: Option<[u32; 2]>) -> Vec<Fragment> {
    let characters: Vec<char> = text.chars().collect();
    let (visible_start, visible_end) = visible(range, characters.len());
    let mut spans = spans(entities);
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

fn spans(entities: &Entities) -> Vec<Span> {
    let links = entities.links.iter().map(|link| {
        Span::new(
            link.indices,
            Some(Fragment::Link {
                label: link.display_url.clone(),
                target: link.expanded_url.clone(),
            }),
        )
    });
    let mentions = entities.mentions.iter().map(|mention| {
        Span::new(
            mention.indices,
            Some(Fragment::Mention {
                handle: mention.screen_name.clone(),
                target: format!("{ORIGIN}/{}", mention.screen_name),
            }),
        )
    });
    let tags = entities.tags.iter().map(|tag| {
        Span::new(
            tag.indices,
            Some(Fragment::Tag {
                label: tag.text.clone(),
                target: format!("{ORIGIN}/hashtag/{}", tag.text),
            }),
        )
    });
    let hidden = entities
        .hidden
        .iter()
        .map(|indices| Span::new(*indices, None));
    links.chain(mentions).chain(tags).chain(hidden).collect()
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
    use crate::wire::entities::{WireHashtag, WireMention, WireUrl};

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
        let links = [link(text, "https://t.co/abc", "example.com")];
        let mentions = [WireMention {
            screen_name: String::from("person"),
            indices: indices(text, "@person"),
        }];
        let tags = [WireHashtag {
            text: String::from("rust"),
            indices: indices(text, "#rust"),
        }];
        let entities = Entities {
            links: &links,
            mentions: &mentions,
            tags: &tags,
            hidden: Vec::new(),
        };
        assert_eq!(
            fragments(text, &entities, None),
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
        let links = [link(text, "https://t.co/link", "example.com")];
        let entities = Entities {
            links: &links,
            hidden: vec![indices(text, "https://t.co/media")],
            ..Entities::default()
        };
        assert_eq!(
            fragments(text, &entities, None),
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
        let mentions = [WireMention {
            screen_name: String::from("reply"),
            indices: indices(text, "@reply"),
        }];
        let entities = Entities {
            mentions: &mentions,
            ..Entities::default()
        };
        assert_eq!(
            fragments(text, &entities, Some([start, end])),
            vec![plain("café ☕ done")]
        );
    }

    #[test]
    fn a_range_past_the_end_is_clamped() {
        assert_eq!(
            fragments("short", &Entities::default(), Some([0, 400])),
            vec![plain("short")]
        );
    }

    #[test]
    fn escaped_characters_are_decoded_once() {
        assert_eq!(
            fragments("a &amp;lt; b &amp; c &gt; d", &Entities::default(), None),
            vec![plain("a &lt; b & c > d")]
        );
    }

    #[test]
    fn only_the_whole_text_is_trimmed() {
        assert_eq!(
            fragments("  plain text  ", &Entities::default(), None),
            vec![plain("plain text")]
        );
    }
}
