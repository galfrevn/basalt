use basalt_model::Fragment;

use crate::wire::tweet::WireEntities;

struct Span {
    start: u32,
    end: u32,
    kind: Fragment,
}

pub(super) fn parse_text(
    text: &str,
    entities: Option<&WireEntities>,
    note_tweet_text: Option<&str>,
    note_tweet_entities: Option<&WireEntities>,
) -> Vec<Fragment> {
    let (body, body_entities) = if let Some(note_text) = note_tweet_text {
        (note_text, note_tweet_entities)
    } else {
        (text, entities)
    };

    let Some(entities) = body_entities else {
        let trimmed = body.trim();
        if trimmed.is_empty() {
            return Vec::new();
        }
        return vec![Fragment::Text {
            text: decode_html_entities(trimmed),
        }];
    };

    let mut spans: Vec<Span> = Vec::new();

    for url_entity in &entities.urls {
        spans.push(Span {
            start: url_entity.indices[0],
            end: url_entity.indices[1],
            kind: Fragment::Link {
                label: url_entity.display_url.clone(),
                target: url_entity.expanded_url.clone(),
            },
        });
    }

    for mention in &entities.user_mentions {
        spans.push(Span {
            start: mention.indices[0],
            end: mention.indices[1],
            kind: Fragment::Mention {
                handle: mention.screen_name.clone(),
                target: format!("https://x.com/{}", mention.screen_name),
            },
        });
    }

    for hashtag in &entities.hashtags {
        spans.push(Span {
            start: hashtag.indices[0],
            end: hashtag.indices[1],
            kind: Fragment::Tag {
                label: hashtag.text.clone(),
                target: format!("https://x.com/hashtag/{}", hashtag.text),
            },
        });
    }

    let media_urls: Vec<&str> = entities.media.iter().map(|m| m.url.as_str()).collect();

    spans.sort_by_key(|s| s.start);

    let removed = remove_media_urls(body, &media_urls);

    let mut fragments: Vec<Fragment> = Vec::new();
    let mut position: usize = 0;
    let chars: Vec<char> = removed.chars().collect();

    for span in &spans {
        let start = span.start as usize;
        let end = span.end as usize;

        if start > position && position <= start {
            let end_bound = start.min(chars.len());
            let leading = chars[position..end_bound].iter().collect::<String>();
            let trimmed_leading = leading.trim_end().to_string();
            if !trimmed_leading.is_empty() {
                fragments.push(Fragment::Text {
                    text: decode_html_entities(&trimmed_leading),
                });
            }
        }

        if position <= end.min(chars.len()) {
            fragments.push(span.kind.clone());
            position = end.min(chars.len());
        }
    }

    if position < chars.len() {
        let trailing: String = chars[position..].iter().collect();
        let trimmed_trailing = trailing.trim().to_string();
        if !trimmed_trailing.is_empty() {
            fragments.push(Fragment::Text {
                text: decode_html_entities(&trimmed_trailing),
            });
        }
    }

    fragments.retain(|f| match f {
        Fragment::Text { text } => !text.is_empty(),
        _ => true,
    });

    merge_adjacent_text(&mut fragments);

    trim_fragment_ends(&mut fragments);

    fragments
}

fn remove_media_urls(text: &str, media_urls: &[&str]) -> String {
    let mut result = text.to_string();
    for url in media_urls {
        result = result.replace(*url, "");
    }
    result
}

fn decode_html_entities(text: &str) -> String {
    text.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
}

fn merge_adjacent_text(fragments: &mut Vec<Fragment>) {
    let mut merged: Vec<Fragment> = Vec::new();
    let mut pending: Option<String> = None;

    for fragment in fragments.drain(..) {
        match fragment {
            Fragment::Text { text } => {
                let combined = match pending.take() {
                    Some(existing) => existing + &text,
                    None => text,
                };
                pending = Some(combined);
            }
            other => {
                if let Some(text) = pending.take() {
                    merged.push(Fragment::Text { text });
                }
                merged.push(other);
            }
        }
    }

    if let Some(text) = pending.take() {
        merged.push(Fragment::Text { text });
    }

    *fragments = merged;
}

fn trim_fragment_ends(fragments: &mut Vec<Fragment>) {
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
