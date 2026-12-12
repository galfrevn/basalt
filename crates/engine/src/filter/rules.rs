use std::collections::{BTreeMap, HashSet};

use basalt_model::{Entry, Filtered, Post, PostEntry, Reason};

use super::phrases::{BAIT, BUILT_IN, WORDS};
use super::text::Words;

type Rule = fn(&Rules, &PostEntry, &Words) -> Option<Reason>;

const ORDER: &[Rule] = &[promoted, bait, words];

struct Phrase {
    text: String,
    words: Words,
}

impl Phrase {
    fn new(text: &str) -> Self {
        Self {
            text: String::from(text),
            words: Words::normalize(text),
        }
    }
}

pub struct Rules {
    bait: Vec<Phrase>,
    built_in: Vec<Phrase>,
    contributed: BTreeMap<String, Vec<Phrase>>,
    hidden: HashSet<String>,
    muted: HashSet<String>,
    #[cfg(test)]
    applications: std::cell::Cell<usize>,
}

impl Rules {
    pub fn new() -> Self {
        Self {
            bait: BAIT.iter().map(|phrase| Phrase::new(phrase)).collect(),
            built_in: WORDS.iter().map(|word| Phrase::new(word)).collect(),
            contributed: BTreeMap::new(),
            hidden: HashSet::new(),
            muted: HashSet::new(),
            #[cfg(test)]
            applications: std::cell::Cell::new(0),
        }
    }

    pub fn set_words(&mut self, source: String, words: Vec<String>) {
        if words.is_empty() {
            self.contributed.remove(&source);
        } else {
            self.contributed
                .insert(source, words.iter().map(|word| Phrase::new(word)).collect());
        }
    }

    pub fn set_hidden(&mut self, identifiers: Vec<String>) {
        self.hidden = identifiers.into_iter().collect();
    }

    pub fn set_muted(&mut self, handles: Vec<String>) {
        self.muted = handles
            .into_iter()
            .map(|handle| handle.to_lowercase())
            .collect();
    }

    #[cfg(test)]
    pub fn applications(&self) -> usize {
        self.applications.get()
    }

    pub fn apply(&self, entry: &Entry) -> Option<Filtered> {
        #[cfg(test)]
        self.applications.set(self.applications.get() + 1);
        let post = match entry {
            Entry::Post(entry) => Some(&entry.post),
            Entry::Notification(entry) => entry.notification.post.as_ref(),
            _ => None,
        };
        let reason = post
            .and_then(|post| {
                quiet_match(post, &|post| self.hidden.contains(&post.identifier.0))
                    .then_some(Reason::Hidden)
                    .or_else(|| {
                        quiet_match(post, &|post| {
                            self.muted.contains(&post.author.handle.to_lowercase())
                        })
                        .then_some(Reason::Muted)
                    })
            })
            .or_else(|| match entry {
                Entry::Post(post) => {
                    let text = Words::of(post);
                    ORDER.iter().find_map(|rule| rule(self, post, &text))
                }
                _ => None,
            })?;
        Some(Filtered {
            entry: entry.clone(),
            reason,
        })
    }

    fn vocabulary(&self) -> impl Iterator<Item = (&str, &Phrase)> {
        let built_in = self.built_in.iter().map(|word| (BUILT_IN, word));
        let contributed = self
            .contributed
            .iter()
            .flat_map(|(source, words)| words.iter().map(move |word| (source.as_str(), word)));
        built_in.chain(contributed)
    }
}

fn quiet_match(post: &Post, matches: &impl Fn(&Post) -> bool) -> bool {
    matches(post)
        || post
            .quote
            .as_deref()
            .is_some_and(|quote| quiet_match(quote, matches))
}

fn promoted(_: &Rules, entry: &PostEntry, _: &Words) -> Option<Reason> {
    entry.is_promoted.then_some(Reason::Promoted)
}

fn bait(rules: &Rules, _: &PostEntry, text: &Words) -> Option<Reason> {
    rules
        .bait
        .iter()
        .find(|phrase| text.contains(&phrase.words))
        .map(|phrase| Reason::Bait {
            phrase: phrase.text.clone(),
        })
}

fn words(rules: &Rules, _: &PostEntry, text: &Words) -> Option<Reason> {
    rules
        .vocabulary()
        .find(|(_, word)| text.contains(&word.words))
        .map(|(source, word)| Reason::Word {
            word: word.text.clone(),
            source: String::from(source),
        })
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        Author, AuthorIdentifier, Counts, EntryIdentifier, Fragment, Post, PostIdentifier,
    };

    use super::*;

    fn entry(text: &str, is_promoted: bool) -> Entry {
        Entry::Post(PostEntry {
            reply_to: None,
            identifier: EntryIdentifier(String::from("entry")),
            post: Post {
                identifier: PostIdentifier(String::from("post")),
                author: Author {
                    identifier: AuthorIdentifier(String::from("author")),
                    name: String::from("Ada"),
                    handle: String::from("ada"),
                    avatar: None,
                    is_verified: false,
                },
                created_at: String::from("2026-01-01T00:00:00Z"),
                text: vec![Fragment::Text {
                    text: String::from(text),
                }],
                media: Vec::new(),
                counts: Counts::default(),
                quote: None,
                permalink: String::from("https://example.com/post"),
                is_liked: false,
                is_reposted: false,
                is_bookmarked: false,
            },
            reposted_by: None,
            is_promoted,
            is_pinned: false,
            line: None,
        })
    }

    fn reason(rules: &Rules, text: &str) -> Option<Reason> {
        rules
            .apply(&entry(text, false))
            .map(|filtered| filtered.reason)
    }

    #[test]
    fn a_person_entry_is_not_filtered_even_when_its_bio_matches() {
        let person = basalt_model::Person {
            identifier: basalt_model::AuthorIdentifier(String::from("person")),
            name: String::from("Person"),
            handle: String::from("person"),
            avatar: None,
            bio: vec![Fragment::Text {
                text: String::from("giveaway"),
            }],
            is_verified: false,
            followers: None,
            is_followed: false,
        };
        let entry = Entry::Person(basalt_model::PersonEntry {
            identifier: EntryIdentifier(String::from("person")),
            person,
        });
        assert_eq!(Rules::new().apply(&entry), None);
    }

    #[test]
    fn a_promoted_entry_is_filtered_with_its_reason() {
        let filtered = Rules::new().apply(&entry("a calm post", true));
        assert_eq!(filtered.map(|hidden| hidden.reason), Some(Reason::Promoted));
    }

    #[test]
    fn promotion_wins_over_every_other_rule() {
        let filtered = Rules::new().apply(&entry("Giveaway! Like if you agree", true));
        assert_eq!(filtered.map(|hidden| hidden.reason), Some(Reason::Promoted));
    }

    #[test]
    fn engagement_bait_matches_across_case_and_punctuation() {
        assert_eq!(
            reason(&Rules::new(), "You WON'T believe this..."),
            Some(Reason::Bait {
                phrase: String::from("you won't believe")
            })
        );
    }

    #[test]
    fn built_in_words_match_whole_words_and_phrases() {
        assert_eq!(
            reason(&Rules::new(), "Free stuff, link in bio!"),
            Some(Reason::Word {
                word: String::from("link in bio"),
                source: String::from(BUILT_IN)
            })
        );
    }

    #[test]
    fn a_word_inside_a_longer_word_does_not_match() {
        assert_eq!(reason(&Rules::new(), "the giveaways archive"), None);
    }

    #[test]
    fn accented_words_keep_their_boundaries() {
        let mut rules = Rules::new();
        rules.set_words(String::from("plugin"), vec![String::from("café")]);
        assert_eq!(reason(&rules, "cafés are lovely"), None);
        assert!(reason(&rules, "a café downtown").is_some());
    }

    #[test]
    fn contributed_words_are_replaced_and_cleared_per_source() {
        let mut rules = Rules::new();
        rules.set_words(String::from("plugin"), vec![String::from("spoiler")]);
        assert_eq!(
            reason(&rules, "no spoiler here"),
            Some(Reason::Word {
                word: String::from("spoiler"),
                source: String::from("plugin")
            })
        );
        rules.set_words(String::from("plugin"), Vec::new());
        assert_eq!(reason(&rules, "no spoiler here"), None);
    }

    #[test]
    fn a_clean_entry_is_not_filtered() {
        assert_eq!(reason(&Rules::new(), "A quiet morning by the sea."), None);
    }

    #[test]
    fn a_hidden_post_is_filtered_until_it_is_restored() {
        let mut rules = Rules::new();
        rules.set_hidden(vec![String::from("post")]);
        assert_eq!(reason(&rules, "calm"), Some(Reason::Hidden));
        rules.set_hidden(Vec::new());
        assert_eq!(reason(&rules, "calm"), None);
    }

    #[test]
    fn a_muted_author_is_filtered_without_case_sensitivity_until_unmuted() {
        let mut rules = Rules::new();
        rules.set_muted(vec![String::from("ADA")]);
        assert_eq!(reason(&rules, "calm"), Some(Reason::Muted));
        rules.set_muted(Vec::new());
        assert_eq!(reason(&rules, "calm"), None);
    }

    #[test]
    fn quiet_rules_filter_quotes_and_notification_previews() {
        let Entry::Post(mut outer) = entry("calm", false) else {
            unreachable!()
        };
        let mut quoted = outer.post.clone();
        quoted.identifier = PostIdentifier("quoted".into());
        quoted.author.handle = "quoted_author".into();
        outer.post.quote = Some(Box::new(quoted));
        let preview = Entry::Notification(basalt_model::NotificationEntry {
            identifier: EntryIdentifier("notification".into()),
            notification: basalt_model::Notification {
                identifier: basalt_model::NotificationIdentifier("notification".into()),
                kind: basalt_model::NotificationKind::Liked,
                people: Vec::new(),
                people_count: 0,
                message: Vec::new(),
                created_at: String::new(),
                post: Some(outer.post.clone()),
                target: None,
            },
        });
        let quoted_entry = Entry::Post(outer);
        let mut rules = Rules::new();
        rules.set_hidden(vec!["quoted".into()]);
        for entry in [&quoted_entry, &preview] {
            assert_eq!(
                rules.apply(entry).map(|item| item.reason),
                Some(Reason::Hidden)
            );
        }
        rules.set_hidden(Vec::new());
        rules.set_muted(vec!["QUOTED_AUTHOR".into()]);
        for entry in [&quoted_entry, &preview] {
            assert_eq!(
                rules.apply(entry).map(|item| item.reason),
                Some(Reason::Muted)
            );
        }
        rules.set_muted(Vec::new());
        rules.set_hidden(vec!["post".into()]);
        assert_eq!(
            rules.apply(&preview).map(|item| item.reason),
            Some(Reason::Hidden)
        );
        rules.set_hidden(Vec::new());
        rules.set_muted(vec!["ADA".into()]);
        assert_eq!(
            rules.apply(&preview).map(|item| item.reason),
            Some(Reason::Muted)
        );
    }
}
