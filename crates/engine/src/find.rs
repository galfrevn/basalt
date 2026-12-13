use std::borrow::Cow;

use basalt_model::{Entry, FindMatch, FindRange, Found, Fragment, Post};

pub fn find<'a>(entries: impl IntoIterator<Item = &'a Entry>, query: &str) -> Found {
    let needle: Vec<char> = query.trim().chars().map(folded).collect();
    let mut loaded = 0u32;
    let mut matches: Vec<FindMatch> = Vec::new();
    for entry in entries {
        let Some(post) = searched(entry) else {
            continue;
        };
        loaded = loaded.saturating_add(1);
        if needle.is_empty() {
            continue;
        }
        let ranges = ranges(&written(&post.text), &needle);
        let quoted = post
            .quote
            .as_deref()
            .map(|quote| self::ranges(&written(&quote.text), &needle))
            .unwrap_or_default();
        if ranges.is_empty() && quoted.is_empty() {
            continue;
        }
        matches.push(FindMatch {
            entry: entry.identifier().clone(),
            ranges,
            quoted,
        });
    }
    Found { loaded, matches }
}

fn searched(entry: &Entry) -> Option<&Post> {
    match entry {
        Entry::Post(entry) => Some(&entry.post),
        Entry::Notification(entry) => entry.notification.post.as_ref(),
        Entry::Person(_) | Entry::List(_) | Entry::Visit(_) | Entry::Hidden(_) => None,
    }
}

pub fn written(fragments: &[Fragment]) -> String {
    fragments.iter().map(shown).collect()
}

fn shown(fragment: &Fragment) -> Cow<'_, str> {
    match fragment {
        Fragment::Text { text } | Fragment::Code { text } | Fragment::CodeBlock { text, .. } => {
            Cow::Borrowed(text)
        }
        Fragment::Link { label, .. } => Cow::Borrowed(label),
        Fragment::Mention { handle, .. } => marked(handle, '@'),
        Fragment::Tag { label, .. } => marked(label, '#'),
    }
}

fn marked(text: &str, mark: char) -> Cow<'_, str> {
    if text.starts_with(mark) {
        Cow::Borrowed(text)
    } else {
        Cow::Owned(format!("{mark}{text}"))
    }
}

fn folded(character: char) -> char {
    character.to_lowercase().next().unwrap_or(character)
}

fn ranges(text: &str, needle: &[char]) -> Vec<FindRange> {
    let mut characters: Vec<char> = Vec::new();
    let mut offsets: Vec<u32> = Vec::new();
    let mut offset = 0u32;
    for character in text.chars() {
        characters.push(folded(character));
        offsets.push(offset);
        offset = offset.saturating_add(u32::try_from(character.len_utf16()).unwrap_or(1));
    }
    offsets.push(offset);
    let mut found: Vec<FindRange> = Vec::new();
    let mut position = 0usize;
    while position + needle.len() <= characters.len() {
        if characters[position..position + needle.len()] == *needle {
            found.push(FindRange {
                start: offsets[position],
                end: offsets[position + needle.len()],
            });
            position += needle.len();
        } else {
            position += 1;
        }
    }
    found
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        Author, AuthorIdentifier, Counts, EntryIdentifier, PostEntry, PostIdentifier,
    };

    use super::*;

    fn post(text: Vec<Fragment>) -> Post {
        Post {
            identifier: PostIdentifier(String::from("post")),
            author: Author {
                identifier: AuthorIdentifier(String::from("author")),
                name: String::from("Reader"),
                handle: String::from("reader"),
                avatar: None,
                is_verified: false,
                joined_at: None,
            },
            created_at: String::new(),
            text,
            media: Vec::new(),
            preview: None,
            counts: Counts::default(),
            quote: None,
            is_quote_unavailable: false,
            poll: None,
            language: None,
            is_sensitive: false,
            permalink: String::new(),
            is_liked: false,
            is_reposted: false,
            is_bookmarked: false,
        }
    }

    fn written_entry(identifier: &str, text: &str) -> Entry {
        fragment_entry(
            identifier,
            vec![Fragment::Text {
                text: String::from(text),
            }],
        )
    }

    fn fragment_entry(identifier: &str, text: Vec<Fragment>) -> Entry {
        Entry::Post(PostEntry {
            reply_to: None,
            identifier: EntryIdentifier(String::from(identifier)),
            post: post(text),
            reposted_by: None,
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }

    fn range(start: u32, end: u32) -> FindRange {
        FindRange { start, end }
    }

    #[test]
    fn a_query_matches_the_text_of_a_post_whatever_the_case() {
        let found = find(
            &[written_entry("one", "Our Cold Start is fine")],
            "cold start",
        );
        assert_eq!(found.matches.len(), 1);
        assert_eq!(found.matches[0].entry, EntryIdentifier(String::from("one")));
        assert_eq!(found.matches[0].ranges, vec![range(4, 14)]);
    }

    #[test]
    fn every_occurrence_in_one_post_is_a_range_of_its_own() {
        let found = find(
            &[written_entry("one", "cold start, then cold stop")],
            "cold",
        );
        assert_eq!(found.matches[0].ranges, vec![range(0, 4), range(17, 21)]);
    }

    #[test]
    fn a_range_counts_the_units_the_interface_counts() {
        let found = find(&[written_entry("one", "🌅 at the cold ridge")], "cold");
        assert_eq!(found.matches[0].ranges, vec![range(10, 14)]);
    }

    #[test]
    fn a_mention_is_matched_with_the_sign_the_reader_sees() {
        let entry = fragment_entry(
            "one",
            vec![
                Fragment::Text {
                    text: String::from("ask "),
                },
                Fragment::Mention {
                    handle: String::from("reader"),
                    target: String::new(),
                },
            ],
        );
        let found = find(&[entry], "@read");
        assert_eq!(found.matches[0].ranges, vec![range(4, 9)]);
    }

    #[test]
    fn a_match_in_a_quoted_post_is_found_without_a_range_in_the_text() {
        let mut entry = fragment_entry(
            "one",
            vec![Fragment::Text {
                text: String::from("worth reading"),
            }],
        );
        if let Entry::Post(ref mut written) = entry {
            written.post.quote = Some(Box::new(post(vec![Fragment::Text {
                text: String::from("about cold start"),
            }])));
        }
        let found = find(&[entry], "cold");
        assert_eq!(found.matches.len(), 1);
        assert!(found.matches[0].ranges.is_empty());
        assert_eq!(found.matches[0].quoted, vec![range(6, 10)]);
    }

    #[test]
    fn the_loaded_count_holds_every_post_the_reader_has_whether_it_matches_or_not() {
        let entries = vec![
            written_entry("one", "cold start"),
            written_entry("two", "warm boot"),
        ];
        let found = find(&entries, "cold");
        assert_eq!(found.loaded, 2);
        assert_eq!(found.matches.len(), 1);
    }

    #[test]
    fn an_empty_query_matches_nothing_and_still_counts_the_posts() {
        let found = find(&[written_entry("one", "cold start")], "   ");
        assert_eq!(found.loaded, 1);
        assert!(found.matches.is_empty());
    }

    #[test]
    fn matches_come_back_in_the_order_the_reader_scrolls_them() {
        let entries = vec![
            written_entry("one", "cold"),
            written_entry("two", "warm"),
            written_entry("three", "cold again"),
        ];
        let found = find(&entries, "cold");
        let order: Vec<&str> = found
            .matches
            .iter()
            .map(|entry| entry.entry.0.as_str())
            .collect();
        assert_eq!(order, vec!["one", "three"]);
    }
}
