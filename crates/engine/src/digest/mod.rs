mod usual;

#[cfg(test)]
mod tests;

use std::collections::{HashMap, HashSet};

use basalt_model::{
    Digest, DigestRules, DigestSection, DigestSectionKind, Entry, EntryIdentifier, Fragment, Post,
    PostEntry, PostIdentifier,
};

use crate::filter::{Rules, Words};
use usual::{Usual, activity, discussion};

pub const OFFER_THRESHOLD: usize = 20;
const DISCUSSED_LIMIT: usize = 5;
const KEYWORD_BOOST: f64 = 1.5;
const DEMOTION: f64 = 1.5;

pub struct Selection {
    missed: u32,
    sections: Vec<(DigestSectionKind, Vec<EntryIdentifier>)>,
}

impl Selection {
    pub fn missed(&self) -> u32 {
        self.missed
    }

    pub fn materialize<'a>(
        &self,
        entries: impl IntoIterator<Item = &'a Entry>,
        filter: &Rules,
    ) -> Digest {
        let index: HashMap<&EntryIdentifier, &Entry> = entries
            .into_iter()
            .map(|entry| (entry.identifier(), entry))
            .collect();
        let sections = self
            .sections
            .iter()
            .filter_map(|(kind, identifiers)| {
                let entries: Vec<PostEntry> = identifiers
                    .iter()
                    .filter_map(|identifier| index.get(identifier).copied())
                    .filter(|entry| filter.apply(entry).is_none())
                    .filter_map(|entry| match entry {
                        Entry::Post(post) => Some(post.clone()),
                        _ => None,
                    })
                    .collect();
                (!entries.is_empty()).then_some(DigestSection {
                    kind: *kind,
                    entries,
                })
            })
            .collect();
        Digest {
            missed: self.missed,
            sections,
        }
    }
}

pub fn missed<'a>(
    feeds: impl IntoIterator<Item = &'a [Entry]>,
    baseline: Option<&str>,
    filter: &Rules,
) -> Vec<&'a PostEntry> {
    let mut kept: Vec<&PostEntry> = Vec::new();
    let mut positions: HashMap<&PostIdentifier, usize> = HashMap::new();
    for entry in feeds.into_iter().flatten() {
        let Entry::Post(post) = entry else {
            continue;
        };
        if baseline.is_some_and(|baseline| post.post.created_at.as_str() <= baseline) {
            continue;
        }
        let existing = positions.get(&post.post.identifier).copied();
        let is_wanted = existing.is_none_or(|position| {
            kept[position].reposted_by.is_some() && post.reposted_by.is_none()
        });
        if !is_wanted || filter.apply(entry).is_some() {
            continue;
        }
        match existing {
            Some(position) => kept[position] = post,
            None => {
                positions.insert(&post.post.identifier, kept.len());
                kept.push(post);
            }
        }
    }
    kept
}

pub fn normalize(rules: DigestRules) -> DigestRules {
    DigestRules {
        accounts: unique(
            rules
                .accounts
                .iter()
                .map(|handle| handle.trim().trim_start_matches('@').to_lowercase()),
        ),
        keywords: unique(rules.keywords.iter().map(|keyword| {
            keyword
                .split_whitespace()
                .collect::<Vec<_>>()
                .join(" ")
                .to_lowercase()
        })),
        author_limit: rules.author_limit.max(1),
        ..rules
    }
}

fn unique(values: impl Iterator<Item = String>) -> Vec<String> {
    let mut seen = HashSet::new();
    values
        .filter(|value| !value.is_empty() && seen.insert(value.clone()))
        .collect()
}

struct Scored<'a> {
    entry: &'a PostEntry,
    score: f64,
    is_close: bool,
    is_topical: bool,
}

pub fn select<'a>(
    missed: &[&'a PostEntry],
    cached: impl IntoIterator<Item = &'a Post>,
    rules: &DigestRules,
) -> Selection {
    let usual = Usual::of(cached);
    let keywords: Vec<Words> = rules
        .keywords
        .iter()
        .map(|keyword| Words::normalize(keyword))
        .collect();
    let mut scored: Vec<Scored> = missed
        .iter()
        .map(|entry| score(entry, &usual, &keywords, rules))
        .collect();
    scored.sort_by(|first, second| {
        second
            .score
            .total_cmp(&first.score)
            .then_with(|| {
                second
                    .entry
                    .post
                    .created_at
                    .cmp(&first.entry.post.created_at)
            })
            .then_with(|| {
                first
                    .entry
                    .post
                    .identifier
                    .0
                    .cmp(&second.entry.post.identifier.0)
            })
    });
    let limit = usize::from(rules.author_limit.max(1));
    let mut per_author: HashMap<&str, usize> = HashMap::new();
    scored.retain(|candidate| {
        if candidate.is_close {
            return true;
        }
        let count = per_author
            .entry(candidate.entry.post.author.identifier.0.as_str())
            .or_default();
        *count += 1;
        *count <= limit
    });
    Selection {
        missed: u32::try_from(missed.len()).unwrap_or(u32::MAX),
        sections: group(scored, &usual, rules),
    }
}

fn score<'a>(
    entry: &'a PostEntry,
    usual: &Usual,
    keywords: &[Words],
    rules: &DigestRules,
) -> Scored<'a> {
    let post = &entry.post;
    let author = &post.author.identifier;
    let is_close = rules
        .accounts
        .iter()
        .any(|handle| handle.eq_ignore_ascii_case(&post.author.handle));
    let matches = if keywords.is_empty() {
        0
    } else {
        let words = Words::of(entry);
        keywords
            .iter()
            .filter(|keyword| words.contains(keyword))
            .count()
    };
    let weight = weight(
        activity(&post.counts),
        usual.activity(author),
        rules.is_engagement_weighted,
    );
    let demotion = DEMOTION
        * (f64::from(u8::from(
            rules.are_reposts_demoted && entry.reposted_by.is_some(),
        )) + f64::from(u8::from(
            rules.are_replies_demoted && entry.reply_to.is_some(),
        )));
    Scored {
        entry,
        score: weight + KEYWORD_BOOST * matches as f64 - demotion,
        is_close,
        is_topical: matches > 0,
    }
}

fn weight(value: u64, usual: f64, is_relative: bool) -> f64 {
    let weight = (1.0 + value as f64).ln();
    if is_relative {
        weight - (1.0 + usual).ln()
    } else {
        weight
    }
}

const ORDER: [DigestSectionKind; 6] = [
    DigestSectionKind::Closely,
    DigestSectionKind::Topics,
    DigestSectionKind::Discussed,
    DigestSectionKind::Links,
    DigestSectionKind::Media,
    DigestSectionKind::Rest,
];

fn group(
    scored: Vec<Scored>,
    usual: &Usual,
    rules: &DigestRules,
) -> Vec<(DigestSectionKind, Vec<EntryIdentifier>)> {
    let mut sections: [Vec<&PostEntry>; ORDER.len()] = Default::default();
    let mut remaining = Vec::new();
    for candidate in scored {
        if candidate.is_close {
            sections[DigestSectionKind::Closely as usize].push(candidate.entry);
        } else if candidate.is_topical {
            sections[DigestSectionKind::Topics as usize].push(candidate.entry);
        } else {
            remaining.push(candidate.entry);
        }
    }
    let mut discussed: Vec<(usize, f64)> = remaining
        .iter()
        .enumerate()
        .filter(|(_, entry)| discussion(&entry.post.counts) > 0)
        .map(|(position, entry)| {
            let post = &entry.post;
            let weight = weight(
                discussion(&post.counts),
                usual.discussion(&post.author.identifier),
                rules.is_engagement_weighted,
            );
            (position, weight)
        })
        .collect();
    discussed.sort_by(|first, second| second.1.total_cmp(&first.1).then(first.0.cmp(&second.0)));
    discussed.truncate(DISCUSSED_LIMIT);
    let chosen: HashSet<usize> = discussed.iter().map(|(position, _)| *position).collect();
    sections[DigestSectionKind::Discussed as usize] = discussed
        .iter()
        .map(|(position, _)| remaining[*position])
        .collect();
    for (position, entry) in remaining.into_iter().enumerate() {
        if !chosen.contains(&position) {
            sections[kind_of(&entry.post) as usize].push(entry);
        }
    }
    ORDER
        .into_iter()
        .zip(sections)
        .filter(|(_, entries)| !entries.is_empty())
        .map(|(kind, entries)| {
            (
                kind,
                entries
                    .into_iter()
                    .map(|entry| entry.identifier.clone())
                    .collect(),
            )
        })
        .collect()
}

fn kind_of(post: &Post) -> DigestSectionKind {
    if has_link(post) {
        DigestSectionKind::Links
    } else if post.media.is_empty() {
        DigestSectionKind::Rest
    } else {
        DigestSectionKind::Media
    }
}

fn has_link(post: &Post) -> bool {
    post.text
        .iter()
        .any(|fragment| matches!(fragment, Fragment::Link { .. }))
}
