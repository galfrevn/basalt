use std::collections::{BTreeMap, HashMap, HashSet};
use std::time::{Duration, SystemTime};

use basalt_model::{
    Entry, EntryIdentifier, FilterCount, FilterPreview, FilterRule, FilterSettings, MutedAccount,
    Post, PostEntry, Reason,
};

use super::phrases::{BAIT, BUILT_IN};
use super::place::Place;
use super::text::{Words, visible};

type Rule = fn(&Rules, &PostEntry, &Words) -> Option<Reason>;

const ORDER: &[(FilterRule, Rule)] = &[
    (FilterRule::Ads, promoted),
    (FilterRule::Bait, bait),
    (FilterRule::Words, words),
    (FilterRule::EmojiReply, emoji_reply),
    (FilterRule::YoungAccount, young_account),
    (FilterRule::RepeatedPost, repeated_post),
];

const PREVIEWED: &[FilterRule] = &[FilterRule::Ads, FilterRule::Bait, FilterRule::Words];

const YOUNG: Duration = Duration::from_secs(30 * 24 * 60 * 60);

const REMEMBERED_TEXTS: usize = 4096;

const DAY_LENGTH: usize = "2026-01-01".len();

fn allows(rule: FilterRule, place: Place) -> bool {
    match rule {
        FilterRule::EmojiReply => place == Place::Conversation,
        FilterRule::YoungAccount => matches!(place, Place::Conversation | Place::Search),
        _ => true,
    }
}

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

#[derive(Default)]
struct Seen {
    day: String,
    owners: HashMap<u64, EntryIdentifier>,
}

pub struct Rules {
    bait: Vec<Phrase>,
    reader: Vec<Phrase>,
    contributed: BTreeMap<String, Vec<Phrase>>,
    enabled: HashSet<FilterRule>,
    hidden: HashSet<String>,
    muted: HashSet<String>,
    young_after: String,
    seen: Seen,
    revision: u64,
    #[cfg(test)]
    applications: std::cell::Cell<usize>,
}

impl Rules {
    pub fn new() -> Self {
        Self {
            bait: BAIT.iter().map(|phrase| Phrase::new(phrase)).collect(),
            reader: Vec::new(),
            contributed: BTreeMap::new(),
            enabled: HashSet::new(),
            hidden: HashSet::new(),
            muted: HashSet::new(),
            young_after: String::new(),
            seen: Seen::default(),
            revision: 0,
            #[cfg(test)]
            applications: std::cell::Cell::new(0),
        }
    }

    pub fn revision(&self) -> u64 {
        self.revision
    }

    pub fn adopt(&mut self, settings: &FilterSettings) {
        self.enabled = settings.enabled.iter().copied().collect();
        self.reader = settings
            .words
            .iter()
            .map(|word| Phrase::new(word))
            .collect();
        self.revision += 1;
    }

    pub fn set_words(&mut self, source: String, words: Vec<String>) {
        if words.is_empty() {
            self.contributed.remove(&source);
        } else {
            self.contributed
                .insert(source, words.iter().map(|word| Phrase::new(word)).collect());
        }
        self.revision += 1;
    }

    pub fn set_hidden(&mut self, identifiers: Vec<String>) {
        self.hidden = identifiers.into_iter().collect();
        self.revision += 1;
    }

    pub fn set_muted(&mut self, accounts: &[MutedAccount]) {
        self.muted = accounts
            .iter()
            .map(|account| account.handle.to_lowercase())
            .collect();
        self.revision += 1;
    }

    pub fn advance(&mut self, now: SystemTime) {
        let day = crate::history::stamp(now);
        self.young_after = crate::history::stamp(now - YOUNG);
        if self.seen.day != day[..DAY_LENGTH] {
            day[..DAY_LENGTH].clone_into(&mut self.seen.day);
            self.seen.owners.clear();
        }
    }

    pub fn remember(&mut self, entry: &Entry) {
        let Entry::Post(post) = entry else {
            return;
        };
        let text = Words::of(post);
        let Some(key) = text.key() else {
            return;
        };
        if self.seen.owners.len() >= REMEMBERED_TEXTS {
            self.seen.owners.clear();
        }
        self.seen
            .owners
            .entry(key)
            .or_insert_with(|| post.identifier.clone());
    }

    #[cfg(test)]
    pub fn applications(&self) -> usize {
        self.applications.get()
    }

    pub fn reason(&self, entry: &Entry, place: Place) -> Option<Reason> {
        #[cfg(test)]
        self.applications.set(self.applications.get() + 1);
        let post = match entry {
            Entry::Post(entry) => Some(&entry.post),
            Entry::Notification(entry) => entry.notification.post.as_ref(),
            _ => None,
        };
        post.and_then(|post| {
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
                ORDER
                    .iter()
                    .filter(|(rule, _)| self.enabled.contains(rule) && allows(*rule, place))
                    .find_map(|(_, apply)| apply(self, post, &text))
            }
            _ => None,
        })
    }

    pub fn preview(&self, entries: &[Entry]) -> FilterPreview {
        let mut counts: Vec<FilterCount> = PREVIEWED
            .iter()
            .map(|rule| FilterCount {
                rule: *rule,
                count: 0,
            })
            .collect();
        let mut examined = 0;
        let mut total = 0;
        for entry in entries {
            let Entry::Post(post) = entry else {
                continue;
            };
            examined += 1;
            let text = Words::of(post);
            let matched = ORDER
                .iter()
                .filter(|(rule, _)| PREVIEWED.contains(rule))
                .find(|(_, apply)| apply(self, post, &text).is_some());
            if let Some((rule, _)) = matched {
                total += 1;
                if let Some(count) = counts.iter_mut().find(|count| &count.rule == rule) {
                    count.count += 1;
                }
            }
        }
        FilterPreview {
            examined,
            total,
            counts,
        }
    }

    fn vocabulary(&self) -> impl Iterator<Item = (&str, &Phrase)> {
        let reader = self.reader.iter().map(|word| (BUILT_IN, word));
        let contributed = self
            .contributed
            .iter()
            .flat_map(|(source, words)| words.iter().map(move |word| (source.as_str(), word)));
        reader.chain(contributed)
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

fn emoji_reply(_: &Rules, entry: &PostEntry, _: &Words) -> Option<Reason> {
    let is_bare_reply =
        entry.reply_to.is_some() && entry.post.media.is_empty() && entry.post.quote.is_none();
    let written = entry
        .post
        .text
        .iter()
        .map(visible)
        .collect::<Vec<_>>()
        .join(" ");
    (is_bare_reply && is_only_symbols(&written)).then_some(Reason::EmojiReply)
}

fn is_only_symbols(text: &str) -> bool {
    let mut has_symbol = false;
    for character in text.chars() {
        if character.is_alphanumeric() {
            return false;
        }
        if !character.is_ascii() && !character.is_whitespace() {
            has_symbol = true;
        }
    }
    has_symbol
}

fn young_account(rules: &Rules, entry: &PostEntry, _: &Words) -> Option<Reason> {
    let joined_at = entry.post.author.joined_at.as_deref()?;
    (!rules.young_after.is_empty() && joined_at > rules.young_after.as_str())
        .then_some(Reason::YoungAccount)
}

fn repeated_post(rules: &Rules, entry: &PostEntry, text: &Words) -> Option<Reason> {
    let key = text.key()?;
    let owner = rules.seen.owners.get(&key)?;
    (owner != &entry.identifier).then_some(Reason::RepeatedPost)
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        Author, AuthorIdentifier, Counts, Fragment, Media, Photo, Post, PostIdentifier,
    };

    use super::*;

    fn settings(enabled: &[FilterRule], words: &[&str]) -> FilterSettings {
        FilterSettings {
            enabled: enabled.to_vec(),
            words: words.iter().map(|word| String::from(*word)).collect(),
            is_shown_inline: false,
        }
    }

    fn fixed() -> Rules {
        let mut rules = Rules::new();
        rules.adopt(&FilterSettings::default());
        rules
    }

    fn proposing(rule: FilterRule) -> Rules {
        let mut rules = Rules::new();
        rules.adopt(&settings(&[rule], &[]));
        rules
    }

    fn entry(text: &str, is_promoted: bool) -> Entry {
        named_entry("entry", text, is_promoted)
    }

    fn named_entry(identifier: &str, text: &str, is_promoted: bool) -> Entry {
        Entry::Post(PostEntry {
            reply_to: None,
            identifier: EntryIdentifier(String::from(identifier)),
            post: Post {
                identifier: PostIdentifier(String::from("post")),
                author: Author {
                    identifier: AuthorIdentifier(String::from("author")),
                    name: String::from("Ada"),
                    handle: String::from("ada"),
                    avatar: None,
                    is_verified: false,
                    joined_at: None,
                },
                created_at: String::from("2026-01-01T00:00:00Z"),
                text: vec![Fragment::Text {
                    text: String::from(text),
                }],
                media: Vec::new(),
                preview: None,
                counts: Counts::default(),
                quote: None,
                is_quote_unavailable: false,
                poll: None,
                language: None,
                is_sensitive: false,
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

    fn reply(identifier: &str, text: &str) -> Entry {
        let Entry::Post(mut post) = named_entry(identifier, text, false) else {
            unreachable!()
        };
        post.reply_to = Some(PostIdentifier(String::from("parent")));
        Entry::Post(post)
    }

    fn reason(rules: &Rules, text: &str) -> Option<Reason> {
        rules.reason(&entry(text, false), Place::Feed)
    }

    #[test]
    fn a_person_entry_is_not_filtered_even_when_its_bio_matches() {
        let person = basalt_model::Person {
            permalink: String::new(),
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
            follows_reader: None,
        };
        let entry = Entry::Person(basalt_model::PersonEntry {
            identifier: EntryIdentifier(String::from("person")),
            person,
        });
        assert_eq!(fixed().reason(&entry, Place::Feed), None);
    }

    #[test]
    fn a_promoted_entry_is_filtered_with_its_reason() {
        assert_eq!(
            fixed().reason(&entry("a calm post", true), Place::Feed),
            Some(Reason::Promoted)
        );
    }

    #[test]
    fn promotion_wins_over_every_other_rule() {
        assert_eq!(
            fixed().reason(&entry("Giveaway! Like if you agree", true), Place::Feed),
            Some(Reason::Promoted)
        );
    }

    #[test]
    fn engagement_bait_matches_across_case_and_punctuation() {
        assert_eq!(
            reason(&fixed(), "You WON'T believe this..."),
            Some(Reason::Bait {
                phrase: String::from("you won't believe")
            })
        );
    }

    #[test]
    fn the_words_the_reader_keeps_match_whole_words_and_phrases() {
        assert_eq!(
            reason(&fixed(), "Free stuff, link in bio!"),
            Some(Reason::Word {
                word: String::from("link in bio"),
                source: String::from(BUILT_IN)
            })
        );
    }

    #[test]
    fn a_word_inside_a_longer_word_does_not_match() {
        assert_eq!(reason(&fixed(), "the giveaways archive"), None);
    }

    #[test]
    fn accented_words_keep_their_boundaries() {
        let mut rules = fixed();
        rules.set_words(String::from("plugin"), vec![String::from("café")]);
        assert_eq!(reason(&rules, "cafés are lovely"), None);
        assert!(reason(&rules, "a café downtown").is_some());
    }

    #[test]
    fn contributed_words_are_replaced_and_cleared_per_source() {
        let mut rules = fixed();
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
        assert_eq!(reason(&fixed(), "A quiet morning by the sea."), None);
    }

    #[test]
    fn a_switched_off_rule_lets_its_posts_through() {
        let mut rules = fixed();
        rules.adopt(&settings(&[FilterRule::Bait], &["giveaway"]));
        assert_eq!(rules.reason(&entry("calm", true), Place::Feed), None);
        assert_eq!(reason(&rules, "a giveaway today"), None);
        assert!(reason(&rules, "like if you agree").is_some());
    }

    #[test]
    fn a_word_the_reader_removed_stops_matching() {
        let mut rules = fixed();
        assert!(reason(&rules, "an airdrop today").is_some());
        rules.adopt(&settings(&[FilterRule::Words], &["giveaway"]));
        assert_eq!(reason(&rules, "an airdrop today"), None);
    }

    #[test]
    fn a_reply_of_only_emoji_is_filtered_under_an_open_post_and_nowhere_else() {
        let rules = proposing(FilterRule::EmojiReply);
        let entry = reply("reply", "🔥🔥 👏");
        assert_eq!(
            rules.reason(&entry, Place::Conversation),
            Some(Reason::EmojiReply)
        );
        assert_eq!(rules.reason(&entry, Place::Feed), None);
    }

    #[test]
    fn a_reply_with_words_or_a_photo_is_not_an_emoji_reply() {
        let rules = proposing(FilterRule::EmojiReply);
        assert_eq!(
            rules.reason(&reply("reply", "🔥 agreed"), Place::Conversation),
            None
        );
        let Entry::Post(mut carrying) = reply("reply", "🔥") else {
            unreachable!()
        };
        carrying.post.media = vec![Media::Photo(Photo {
            source: String::from("https://example.com/photo.jpg"),
            original: String::from("https://example.com/photo.jpg"),
            width: 1,
            height: 1,
            description: None,
        })];
        assert_eq!(
            rules.reason(&Entry::Post(carrying), Place::Conversation),
            None
        );
    }

    #[test]
    fn a_reply_of_only_punctuation_is_not_an_emoji_reply() {
        let rules = proposing(FilterRule::EmojiReply);
        assert_eq!(
            rules.reason(&reply("reply", "..."), Place::Conversation),
            None
        );
    }

    #[test]
    fn an_account_younger_than_thirty_days_is_filtered_in_replies_and_search_only() {
        let mut rules = proposing(FilterRule::YoungAccount);
        rules.advance(SystemTime::UNIX_EPOCH + Duration::from_secs(1_800_000_000));
        let Entry::Post(mut young) = entry("hello", false) else {
            unreachable!()
        };
        young.post.author.joined_at = Some(String::from("2027-01-10T00:00:00Z"));
        let young = Entry::Post(young);
        for place in [Place::Conversation, Place::Search] {
            assert_eq!(rules.reason(&young, place), Some(Reason::YoungAccount));
        }
        assert_eq!(rules.reason(&young, Place::Feed), None);
    }

    #[test]
    fn an_older_account_and_an_unknown_one_are_never_young() {
        let mut rules = proposing(FilterRule::YoungAccount);
        rules.advance(SystemTime::UNIX_EPOCH + Duration::from_secs(1_800_000_000));
        let Entry::Post(mut older) = entry("hello", false) else {
            unreachable!()
        };
        older.post.author.joined_at = Some(String::from("2019-01-10T00:00:00Z"));
        assert_eq!(rules.reason(&Entry::Post(older), Place::Conversation), None);
        assert_eq!(
            rules.reason(&entry("hello", false), Place::Conversation),
            None
        );
    }

    #[test]
    fn a_copy_of_a_post_seen_today_is_filtered_and_the_first_one_is_kept() {
        let mut rules = proposing(FilterRule::RepeatedPost);
        rules.advance(SystemTime::UNIX_EPOCH + Duration::from_secs(1_800_000_000));
        let first = named_entry("first", "the same words twice", false);
        let second = named_entry("second", "The same words, twice!", false);
        rules.remember(&first);
        rules.remember(&second);
        assert_eq!(rules.reason(&first, Place::Feed), None);
        assert_eq!(
            rules.reason(&second, Place::Feed),
            Some(Reason::RepeatedPost)
        );
    }

    #[test]
    fn a_new_day_forgets_the_posts_seen_the_day_before() {
        let mut rules = proposing(FilterRule::RepeatedPost);
        let yesterday = SystemTime::UNIX_EPOCH + Duration::from_secs(1_800_000_000);
        rules.advance(yesterday);
        rules.remember(&named_entry("first", "the same words twice", false));
        rules.advance(yesterday + Duration::from_secs(24 * 60 * 60));
        let second = named_entry("second", "the same words twice", false);
        rules.remember(&second);
        assert_eq!(rules.reason(&second, Place::Feed), None);
    }

    #[test]
    fn a_hidden_post_is_filtered_until_it_is_restored() {
        let mut rules = fixed();
        rules.set_hidden(vec![String::from("post")]);
        assert_eq!(reason(&rules, "calm"), Some(Reason::Hidden));
        rules.set_hidden(Vec::new());
        assert_eq!(reason(&rules, "calm"), None);
    }

    #[test]
    fn a_muted_author_is_filtered_without_case_sensitivity_until_unmuted() {
        let mut rules = fixed();
        rules.set_muted(&[MutedAccount::new(String::from("ADA"), None)]);
        assert_eq!(reason(&rules, "calm"), Some(Reason::Muted));
        rules.set_muted(&[]);
        assert_eq!(reason(&rules, "calm"), None);
    }

    #[test]
    fn a_dry_run_counts_each_post_once_under_the_rule_that_catches_it_first() {
        let rules = fixed();
        let entries = [
            entry("a calm post", true),
            entry("Giveaway! Like if you agree", false),
            entry("an airdrop today", false),
            entry("a quiet morning", false),
        ];
        let preview = rules.preview(&entries);
        assert_eq!(preview.examined, 4);
        assert_eq!(preview.total, 3);
        assert_eq!(
            preview.counts,
            vec![
                FilterCount {
                    rule: FilterRule::Ads,
                    count: 1
                },
                FilterCount {
                    rule: FilterRule::Bait,
                    count: 1
                },
                FilterCount {
                    rule: FilterRule::Words,
                    count: 1
                },
            ]
        );
    }

    #[test]
    fn a_dry_run_counts_the_rules_that_are_switched_off() {
        let mut rules = fixed();
        rules.adopt(&settings(&[], &["airdrop"]));
        let preview = rules.preview(&[entry("an airdrop today", false)]);
        assert_eq!(preview.total, 1);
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
                is_unread: false,
            },
        });
        let quoted_entry = Entry::Post(outer);
        let mut rules = fixed();
        rules.set_hidden(vec!["quoted".into()]);
        for entry in [&quoted_entry, &preview] {
            assert_eq!(rules.reason(entry, Place::Feed), Some(Reason::Hidden));
        }
        rules.set_hidden(Vec::new());
        rules.set_muted(&[MutedAccount::new(String::from("QUOTED_AUTHOR"), None)]);
        for entry in [&quoted_entry, &preview] {
            assert_eq!(rules.reason(entry, Place::Feed), Some(Reason::Muted));
        }
        rules.set_muted(&[]);
        rules.set_hidden(vec!["post".into()]);
        assert_eq!(rules.reason(&preview, Place::Feed), Some(Reason::Hidden));
        rules.set_hidden(Vec::new());
        rules.set_muted(&[MutedAccount::new(String::from("ADA"), None)]);
        assert_eq!(rules.reason(&preview, Place::Feed), Some(Reason::Muted));
    }
}
