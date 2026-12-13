use std::time::Instant;

use basalt_model::{
    Author, AuthorIdentifier, Counts, DigestRules, DigestSectionKind, Entry, EntryIdentifier,
    Fragment, Media, Photo, Post, PostEntry, PostIdentifier,
};

use super::{missed, normalize, select};
use crate::filter::Rules;

const LONG_AGO: &str = "2026-02-28T00:00:00Z";

struct Draft {
    identifier: String,
    handle: String,
    minute: u32,
    likes: u32,
    replies: u32,
    text: String,
    has_link: bool,
    has_media: bool,
    reposted_by: Option<String>,
    is_reply: bool,
}

fn draft(identifier: &str, handle: &str) -> Draft {
    Draft {
        identifier: identifier.into(),
        handle: handle.into(),
        minute: 0,
        likes: 0,
        replies: 0,
        text: String::from("a calm post"),
        has_link: false,
        has_media: false,
        reposted_by: None,
        is_reply: false,
    }
}

fn author(handle: &str) -> Author {
    Author {
        identifier: AuthorIdentifier(format!("author-{handle}")),
        name: handle.to_uppercase(),
        handle: handle.into(),
        avatar: None,
        is_verified: false,
        joined_at: None,
    }
}

impl Draft {
    fn minute(self, minute: u32) -> Self {
        Self { minute, ..self }
    }

    fn likes(self, likes: u32) -> Self {
        Self { likes, ..self }
    }

    fn replies(self, replies: u32) -> Self {
        Self { replies, ..self }
    }

    fn text(self, text: &str) -> Self {
        Self {
            text: text.into(),
            ..self
        }
    }

    fn link(self) -> Self {
        Self {
            has_link: true,
            ..self
        }
    }

    fn media(self) -> Self {
        Self {
            has_media: true,
            ..self
        }
    }

    fn reposted_by(self, handle: &str) -> Self {
        Self {
            reposted_by: Some(handle.into()),
            ..self
        }
    }

    fn reply(self) -> Self {
        Self {
            is_reply: true,
            ..self
        }
    }

    fn entry(&self) -> Entry {
        let mut text = vec![Fragment::Text {
            text: self.text.clone(),
        }];
        if self.has_link {
            text.push(Fragment::Link {
                label: String::from("example.org"),
                target: String::from("https://example.org/article"),
            });
        }
        let media = if self.has_media {
            vec![Media::Photo(Photo {
                source: String::from("https://example.org/photo.jpg"),
                original: String::from("https://example.org/photo.jpg"),
                width: 800,
                height: 600,
                description: None,
            })]
        } else {
            Vec::new()
        };
        let entry_identifier = match &self.reposted_by {
            Some(reposter) => format!("{}-by-{reposter}", self.identifier),
            None => self.identifier.clone(),
        };
        Entry::Post(PostEntry {
            identifier: EntryIdentifier(entry_identifier),
            post: Post {
                identifier: PostIdentifier(self.identifier.clone()),
                author: author(&self.handle),
                created_at: format!(
                    "2026-03-01T{:02}:{:02}:00Z",
                    self.minute / 60,
                    self.minute % 60
                ),
                text,
                media,
                preview: None,
                counts: Counts {
                    replies: self.replies,
                    likes: self.likes,
                    ..Counts::default()
                },
                quote: None,
                is_quote_unavailable: false,
                poll: None,
                language: None,
                is_sensitive: false,
                permalink: String::new(),
                is_liked: false,
                is_reposted: false,
                is_bookmarked: false,
            },
            reply_to: self
                .is_reply
                .then(|| PostIdentifier(String::from("parent"))),
            reposted_by: self.reposted_by.as_deref().map(author),
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }
}

fn posts(entries: &[Entry]) -> impl Iterator<Item = &Post> {
    entries.iter().filter_map(|entry| match entry {
        Entry::Post(post) => Some(&post.post),
        _ => None,
    })
}

fn sections(entries: &[Entry], rules: &DigestRules) -> Vec<(DigestSectionKind, Vec<String>)> {
    let filter = Rules::new();
    let missed = missed([entries], LONG_AGO, &filter);
    let selection = select(&missed, posts(entries), rules);
    selection
        .sections
        .into_iter()
        .map(|(kind, identifiers)| {
            (
                kind,
                identifiers
                    .into_iter()
                    .map(|identifier| identifier.0)
                    .collect(),
            )
        })
        .collect()
}

fn order(entries: &[Entry], rules: &DigestRules) -> Vec<String> {
    sections(entries, rules)
        .into_iter()
        .flat_map(|(_, identifiers)| identifiers)
        .collect()
}

fn unweighted() -> DigestRules {
    DigestRules {
        is_engagement_weighted: false,
        ..DigestRules::default()
    }
}

#[test]
fn a_post_doing_better_than_its_author_usually_does_ranks_above_a_routine_popular_post() {
    let entries = vec![
        draft("routine", "famous").likes(900).entry(),
        draft("usual-1", "famous").likes(1000).entry(),
        draft("usual-2", "famous").likes(1100).entry(),
        draft("breakout", "quiet").likes(60).entry(),
        draft("usual-3", "quiet").likes(2).entry(),
        draft("usual-4", "quiet").likes(1).entry(),
    ];
    let rules = DigestRules {
        author_limit: 5,
        ..DigestRules::default()
    };
    let ranked = order(&entries, &rules);
    assert_eq!(ranked.first().map(String::as_str), Some("breakout"));
    assert_eq!(
        order(
            &entries,
            &DigestRules {
                author_limit: 5,
                ..unweighted()
            }
        )
        .first()
        .map(String::as_str),
        Some("usual-2")
    );
}

#[test]
fn engagement_of_cached_posts_outside_the_digest_sets_the_authors_usual() {
    let new = vec![
        draft("big-routine", "famous").likes(500).minute(30).entry(),
        draft("small-breakout", "quiet")
            .likes(40)
            .minute(30)
            .entry(),
    ];
    let profile = vec![
        draft("old-famous", "famous").likes(800).entry(),
        draft("old-quiet", "quiet").likes(1).entry(),
    ];
    let filter = Rules::new();
    let missed = missed([new.as_slice()], LONG_AGO, &filter);
    let selection = select(
        &missed,
        posts(&new).chain(posts(&profile)),
        &DigestRules::default(),
    );
    let ranked: Vec<&str> = selection
        .sections
        .iter()
        .flat_map(|(_, identifiers)| identifiers.iter().map(|identifier| identifier.0.as_str()))
        .collect();
    assert_eq!(ranked, ["small-breakout", "big-routine"]);
}

#[test]
fn posts_are_grouped_into_sections_in_a_fixed_order() {
    let entries = vec![
        draft("plain", "plain").entry(),
        draft("photo", "photographer").media().entry(),
        draft("article", "writer").link().entry(),
        draft("debate", "debater").replies(40).entry(),
        draft("topic", "someone").text("notes on rust").entry(),
        draft("friend", "ada").entry(),
    ];
    let rules = DigestRules {
        accounts: vec![String::from("ada")],
        keywords: vec![String::from("rust")],
        ..DigestRules::default()
    };
    assert_eq!(
        sections(&entries, &rules),
        [
            (DigestSectionKind::Closely, vec![String::from("friend")]),
            (DigestSectionKind::Topics, vec![String::from("topic")]),
            (DigestSectionKind::Discussed, vec![String::from("debate")]),
            (DigestSectionKind::Links, vec![String::from("article")]),
            (DigestSectionKind::Media, vec![String::from("photo")]),
            (DigestSectionKind::Rest, vec![String::from("plain")]),
        ]
    );
}

#[test]
fn a_followed_account_matches_its_handle_in_any_case() {
    let entries = vec![draft("friend", "AdaLove").entry()];
    let rules = normalize(DigestRules {
        accounts: vec![String::from("@adalove ")],
        ..DigestRules::default()
    });
    assert_eq!(
        sections(&entries, &rules),
        [(DigestSectionKind::Closely, vec![String::from("friend")])]
    );
}

#[test]
fn most_discussed_keeps_the_five_with_the_most_conversation_and_the_rest_fall_through() {
    let entries: Vec<Entry> = (1..=7)
        .map(|replies| {
            draft(&format!("talk-{replies}"), &format!("author-{replies}"))
                .replies(replies * 10)
                .entry()
        })
        .collect();
    let grouped = sections(&entries, &unweighted());
    assert_eq!(
        grouped,
        [
            (
                DigestSectionKind::Discussed,
                ["talk-7", "talk-6", "talk-5", "talk-4", "talk-3"]
                    .map(String::from)
                    .to_vec()
            ),
            (
                DigestSectionKind::Rest,
                ["talk-2", "talk-1"].map(String::from).to_vec()
            ),
        ]
    );
}

#[test]
fn each_author_keeps_only_their_best_posts_up_to_the_limit() {
    let entries: Vec<Entry> = (1..=5)
        .map(|likes| {
            draft(&format!("post-{likes}"), "prolific")
                .likes(likes)
                .entry()
        })
        .collect();
    let rules = DigestRules {
        author_limit: 2,
        ..unweighted()
    };
    assert_eq!(order(&entries, &rules), ["post-5", "post-4"]);
}

#[test]
fn a_limit_of_zero_still_keeps_one_post_per_author() {
    let entries = vec![
        draft("first", "prolific").likes(1).entry(),
        draft("second", "prolific").likes(9).entry(),
    ];
    let rules = DigestRules {
        author_limit: 0,
        ..unweighted()
    };
    assert_eq!(order(&entries, &rules), ["second"]);
}

#[test]
fn people_you_never_want_to_miss_are_never_capped() {
    let entries: Vec<Entry> = (1..=4)
        .map(|minute| {
            draft(&format!("friend-{minute}"), "ada")
                .minute(minute)
                .entry()
        })
        .collect();
    let rules = DigestRules {
        accounts: vec![String::from("ada")],
        author_limit: 1,
        ..DigestRules::default()
    };
    assert_eq!(order(&entries, &rules).len(), 4);
}

#[test]
fn a_keyword_lifts_a_post_above_a_more_popular_one_of_the_same_author() {
    let entries = vec![
        draft("popular", "writer").likes(3).entry(),
        draft("relevant", "writer").text("a rust release").entry(),
    ];
    let rules = DigestRules {
        keywords: vec![String::from("rust")],
        author_limit: 1,
        ..unweighted()
    };
    assert_eq!(
        sections(&entries, &rules),
        [(DigestSectionKind::Topics, vec![String::from("relevant")])]
    );
}

#[test]
fn demoted_reposts_and_replies_fall_below_slightly_less_popular_posts() {
    let entries = vec![
        draft("repost", "first")
            .likes(8)
            .reposted_by("friend")
            .entry(),
        draft("reply", "second").likes(8).reply().entry(),
        draft("original", "third").likes(5).entry(),
    ];
    assert_eq!(
        order(&entries, &unweighted()),
        ["reply", "repost-by-friend", "original"]
    );
    let rules = DigestRules {
        are_reposts_demoted: true,
        are_replies_demoted: true,
        ..unweighted()
    };
    assert_eq!(
        order(&entries, &rules),
        ["original", "reply", "repost-by-friend"]
    );
}

#[test]
fn only_posts_newer_than_the_baseline_and_not_filtered_are_missed() {
    let mut promoted = draft("promoted", "brand").minute(50).entry();
    if let Entry::Post(post) = &mut promoted {
        post.is_promoted = true;
    }
    let entries = vec![
        draft("new", "ada").minute(40).entry(),
        promoted,
        draft("seen", "ada").minute(20).entry(),
        draft("older", "ada").minute(10).entry(),
    ];
    let mut filter = Rules::new();
    filter.adopt(&basalt_model::FilterSettings::default());
    let identifiers: Vec<&str> = missed([entries.as_slice()], "2026-03-01T00:20:00Z", &filter)
        .into_iter()
        .map(|entry| entry.identifier.0.as_str())
        .collect();
    assert_eq!(identifiers, ["new"]);
}

#[test]
fn a_post_in_both_tabs_is_missed_once_preferring_the_original_over_a_repost() {
    let following = vec![draft("shared", "ada").reposted_by("friend").entry()];
    let for_you = vec![
        draft("shared", "ada").entry(),
        draft("other", "noa").entry(),
    ];
    let mut filter = Rules::new();
    filter.adopt(&basalt_model::FilterSettings::default());
    let identifiers: Vec<&str> = missed(
        [following.as_slice(), for_you.as_slice()],
        LONG_AGO,
        &filter,
    )
    .into_iter()
    .map(|entry| entry.identifier.0.as_str())
    .collect();
    assert_eq!(identifiers, ["shared", "other"]);
}

#[test]
fn rules_are_normalized_before_they_are_used() {
    let rules = normalize(DigestRules {
        accounts: vec![
            String::from(" @Ada "),
            String::from("ada"),
            String::from(""),
        ],
        keywords: vec![
            String::from("  Rust   Lang "),
            String::from("rust lang"),
            String::from(" "),
        ],
        author_limit: 0,
        ..DigestRules::default()
    });
    assert_eq!(rules.accounts, ["ada"]);
    assert_eq!(rules.keywords, ["rust lang"]);
    assert_eq!(rules.author_limit, 1);
}

#[test]
fn materializing_shows_the_current_copy_and_drops_posts_filtered_since() {
    let entries = vec![
        draft("kept", "ada").likes(2).entry(),
        draft("hidden", "noa").likes(1).entry(),
    ];
    let filter = Rules::new();
    let missed = missed([entries.as_slice()], LONG_AGO, &filter);
    let selection = select(&missed, posts(&entries), &unweighted());
    let mut changed = entries.clone();
    if let Some(Entry::Post(post)) = changed.first_mut() {
        post.post.is_liked = true;
    }
    let mut later = Rules::new();
    later.set_hidden(vec![String::from("hidden")]);
    let digest = selection.materialize(&changed, &later);
    assert_eq!(digest.missed, 2);
    let shown: Vec<(&str, bool)> = digest
        .sections
        .iter()
        .flat_map(|section| section.entries.iter())
        .map(|entry| (entry.identifier.0.as_str(), entry.post.is_liked))
        .collect();
    assert_eq!(shown, [("kept", true)]);
}

fn many(count: u32) -> Vec<Entry> {
    (0..count)
        .map(|position| {
            let mut post = draft(
                &format!("post-{position}"),
                &format!("author-{}", position % 97),
            )
            .minute(position % 1440)
            .likes(position * 7 % 503)
            .replies(position * 3 % 41)
            .text(if position % 11 == 0 {
                "news about rust and design"
            } else {
                "a calm post about the morning"
            });
            if position % 5 == 0 {
                post = post.media();
            }
            if position % 7 == 0 {
                post = post.link();
            }
            if position % 13 == 0 {
                post = post.reposted_by("friend");
            }
            post.entry()
        })
        .collect()
}

fn busy_rules() -> DigestRules {
    DigestRules {
        accounts: vec![String::from("author-3"), String::from("author-40")],
        keywords: vec![String::from("rust"), String::from("design")],
        are_reposts_demoted: true,
        ..DigestRules::default()
    }
}

#[test]
fn a_few_thousand_entries_give_the_same_digest_every_time_and_in_any_input_order() {
    let entries = many(3000);
    let rules = busy_rules();
    let first = sections(&entries, &rules);
    assert_eq!(sections(&entries, &rules), first);
    let mut reversed = entries.clone();
    reversed.reverse();
    assert_eq!(sections(&reversed, &rules), first);
}

#[test]
#[ignore = "a benchmark: cargo test -p basalt-engine --release digest -- --ignored --nocapture"]
fn digesting_a_few_thousand_entries_prints_its_timings() {
    let filter = Rules::new();
    let rules = busy_rules();
    for count in [500, 3000, 6000] {
        let entries = many(count);
        let mut timings = Vec::new();
        for _ in 0..51 {
            let started = Instant::now();
            let missed = missed([entries.as_slice()], "2026-03-01T02:00:00Z", &filter);
            let selection = select(&missed, posts(&entries), &rules);
            let digest = selection.materialize(&entries, &filter);
            timings.push(started.elapsed());
            assert!(digest.missed > 0);
        }
        timings.sort();
        println!(
            "digest entries={count} runs={} min_us={} median_us={} max_us={}",
            timings.len(),
            timings[0].as_micros(),
            timings[timings.len() / 2].as_micros(),
            timings[timings.len() - 1].as_micros()
        );
    }
}
