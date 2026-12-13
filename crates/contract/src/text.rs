use basalt_model::Fragment;

use crate::entities::Entities;

pub(crate) const ORIGIN: &str = "https://x.com";

pub(crate) fn person_address(handle: &str) -> String {
    format!("{ORIGIN}/{handle}")
}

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
    let code = code_spans(&characters, &spans, visible_start, visible_end);
    spans.retain(|span| {
        !code
            .iter()
            .any(|item| span.start < item.end && span.end > item.start)
    });
    spans.extend(code);
    spans.sort_by_key(|span| span.start);
    let mut fragments = Vec::new();
    let mut position = visible_start;
    for span in spans {
        if span.start < position {
            continue;
        }
        push_text(
            &mut fragments,
            &decode(&characters[position..span.start].iter().collect::<String>()),
        );
        fragments.extend(span.fragment);
        position = span.end;
    }
    push_text(
        &mut fragments,
        &decode(&characters[position..visible_end].iter().collect::<String>()),
    );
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
                target: person_address(&mention.screen_name),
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

fn push_text(fragments: &mut Vec<Fragment>, text: &str) {
    if text.is_empty() {
        return;
    }
    match fragments.last_mut() {
        Some(Fragment::Text { text: previous }) => previous.push_str(text),
        _ => fragments.push(Fragment::Text {
            text: text.to_string(),
        }),
    }
}

fn code_text(characters: &[char], entities: &[Span], start: usize, end: usize) -> String {
    let mut links: Vec<_> = entities
        .iter()
        .filter(|span| span.start >= start && span.end <= end)
        .filter_map(|span| match &span.fragment {
            Some(Fragment::Link { target, .. }) => Some((span, target)),
            _ => None,
        })
        .collect();
    links.sort_by_key(|(span, _)| span.start);
    let mut text = String::new();
    let mut position = start;
    for (span, target) in links {
        if span.start < position {
            continue;
        }
        text.push_str(&decode(
            &characters[position..span.start].iter().collect::<String>(),
        ));
        text.push_str(target);
        position = span.end;
    }
    text.push_str(&decode(
        &characters[position..end].iter().collect::<String>(),
    ));
    text
}

fn code_spans(characters: &[char], entities: &[Span], start: usize, end: usize) -> Vec<Span> {
    let mut protected = vec![false; characters.len()];
    for entity in entities {
        protected[entity.start..entity.end].fill(true);
    }
    let is_fence = |position: usize| {
        position + 3 <= end
            && characters[position..position + 3] == ['`', '`', '`']
            && protected[position..position + 3]
                .iter()
                .all(|is_protected| !is_protected)
    };
    let mut result = Vec::new();
    let mut position = start;
    while position < end {
        if characters[position] != '`' || protected[position] {
            position += 1;
            continue;
        }
        if is_fence(position) {
            let Some(line_end) = (position + 3..end).find(|&index| characters[index] == '\n')
            else {
                break;
            };
            let Some(close) = (line_end + 1..end).find(|&index| {
                (index == line_end + 1 || characters[index - 1] == '\n')
                    && is_fence(index)
                    && (index + 3..end)
                        .take_while(|&next| characters[next] != '\n')
                        .all(|next| characters[next] == ' ')
            }) else {
                break;
            };
            let language = characters[position + 3..line_end]
                .iter()
                .collect::<String>();
            let text = code_text(characters, entities, line_end + 1, close);
            let close_end = (close + 3..end)
                .find(|&index| characters[index] != ' ')
                .unwrap_or(end);
            result.push(Span {
                start: position,
                end: close_end,
                fragment: Some(Fragment::CodeBlock {
                    language: (!language.trim().is_empty()).then(|| language.trim().to_string()),
                    text,
                }),
            });
            position = close_end;
        } else {
            let Some(close) =
                (position + 1..end).find(|&index| characters[index] == '`' && !protected[index])
            else {
                break;
            };
            let text = code_text(characters, entities, position + 1, close);
            result.push(Span {
                start: position,
                end: close + 1,
                fragment: Some(Fragment::Code { text }),
            });
            position = close + 1;
        }
    }
    result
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
            url: Some(String::from(short)),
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

    #[test]
    fn inline_code_and_fenced_code_decode_entities_once() {
        let result = fragments(
            "try `a &amp; b`\n```rust\n&lt;x&gt;\n```",
            &Entities::default(),
            None,
        );
        assert_eq!(
            serde_json::to_value(result).unwrap(),
            serde_json::json!([
                {"kind": "text", "text": "try "},
                {"kind": "code", "text": "a & b"},
                {"kind": "text", "text": "\n"},
                {"kind": "codeBlock", "language": "rust", "text": "<x>\n"}
            ])
        );
    }

    #[test]
    fn unclosed_delimiters_remain_plain_text() {
        for text in [
            "a `unfinished",
            "```rust\nunfinished",
            "a ```unfinished `x`",
        ] {
            assert_eq!(
                fragments(text, &Entities::default(), None),
                vec![plain(text)]
            );
        }
    }

    #[test]
    fn backticks_inside_a_link_are_not_code_delimiters() {
        let text = "before https://example.test/`part` after";
        let links = [link(text, "https://example.test/`part`", "example.test")];
        let entities = Entities {
            links: &links,
            ..Entities::default()
        };
        assert_eq!(
            fragments(text, &entities, None),
            vec![
                plain("before "),
                Fragment::Link {
                    label: "example.test".into(),
                    target: "https://example.test".into()
                },
                plain(" after"),
            ]
        );
    }

    #[test]
    fn a_fence_without_a_language_is_a_code_block() {
        let result = fragments("```\nhello\n```", &Entities::default(), None);
        assert_eq!(
            serde_json::to_value(result).unwrap(),
            serde_json::json!([
                {"kind": "codeBlock", "language": null, "text": "hello\n"}
            ])
        );
    }

    #[test]
    fn code_can_contain_a_link_entity_without_losing_its_fences() {
        let text = "```\nvisit https://example.test/`part` &amp; more\n```";
        let links = [link(text, "https://example.test/`part`", "example.test")];
        let entities = Entities {
            links: &links,
            ..Entities::default()
        };
        assert_eq!(
            serde_json::to_value(fragments(text, &entities, None)).unwrap(),
            serde_json::json!([
                {"kind": "codeBlock", "language": null, "text": "visit https://example.test & more\n"}
            ])
        );
    }

    #[test]
    fn a_closing_fence_must_occupy_a_whole_line() {
        let text = "```rust\nlet x = ```;\n```suffix\n```   \nafter";
        assert_eq!(
            serde_json::to_value(fragments(text, &Entities::default(), None)).unwrap(),
            serde_json::json!([
                {"kind": "codeBlock", "language": "rust", "text": "let x = ```;\n```suffix\n"},
                {"kind": "text", "text": "\nafter"}
            ])
        );
    }

    #[test]
    fn inline_code_expands_shortened_link_entities() {
        let text = "try `https://t.co/abc` now";
        let links = [link(text, "https://t.co/abc", "example.com/full")];
        let entities = Entities {
            links: &links,
            ..Entities::default()
        };
        assert_eq!(
            fragments(text, &entities, None),
            vec![
                plain("try "),
                Fragment::Code {
                    text: "https://example.com/full".into()
                },
                plain(" now")
            ]
        );
    }
}
