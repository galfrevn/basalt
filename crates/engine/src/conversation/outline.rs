use std::collections::{HashMap, HashSet};

use basalt_model::{Entry, EntryIdentifier, Line, PostEntry, PostIdentifier};

use super::tree::{Placed, Tree};

pub struct Outline<'a> {
    pub focal: &'a PostIdentifier,
    pub focal_position: Option<usize>,
    pub collapsed: &'a HashSet<PostIdentifier>,
    pub is_nested: bool,
}

struct Row {
    entry: PostEntry,
    rails: Vec<bool>,
    parent: Option<usize>,
    ordinal: u32,
    replies: u32,
    is_collapsed: bool,
    has_more: bool,
}

impl Row {
    fn new(entry: PostEntry, parent: Option<usize>, ordinal: usize) -> Self {
        Self {
            entry,
            rails: Vec::new(),
            parent,
            ordinal: count(ordinal),
            replies: 0,
            is_collapsed: false,
            has_more: false,
        }
    }
}

struct Sections {
    ancestors: Vec<PostEntry>,
    focal: Option<PostEntry>,
    replies: Vec<PostEntry>,
    others: Vec<Entry>,
}

impl Outline<'_> {
    pub fn arrange(&self, store: &[Entry], visible: Vec<Entry>) -> Vec<Entry> {
        let Sections {
            ancestors,
            focal,
            replies,
            others,
        } = self.sections(store, visible);
        let mut rows: Vec<Row> = Vec::new();
        let mut chain: HashMap<PostIdentifier, usize> = HashMap::new();
        for entry in ancestors.into_iter().chain(focal) {
            let parent = entry
                .reply_to
                .as_ref()
                .and_then(|parent| chain.get(parent).copied());
            chain
                .entry(entry.post.identifier.clone())
                .or_insert(rows.len());
            rows.push(Row::new(entry, parent, rows.len() + 1));
        }
        let focal_row = rows
            .last()
            .filter(|row| &row.entry.post.identifier == self.focal)
            .map(|_| rows.len() - 1);
        let replies = if self.is_nested {
            self.nest(&mut rows, replies, focal_row, &loaded_replies(store))
        } else {
            follow(&mut rows, replies, focal_row)
        };
        if let Some(focal_row) = focal_row {
            rows[focal_row].replies = count(replies);
        }
        draw(rows, focal_row).chain(others).collect()
    }

    fn sections(&self, store: &[Entry], visible: Vec<Entry>) -> Sections {
        let split = store
            .iter()
            .position(|entry| post_of(entry).is_some_and(|post| self.is_focal(post)))
            .or(self.focal_position)
            .unwrap_or(0)
            .min(store.len());
        let before: HashSet<&EntryIdentifier> =
            store[..split].iter().map(Entry::identifier).collect();
        let mut sections = Sections {
            ancestors: Vec::new(),
            focal: None,
            replies: Vec::new(),
            others: Vec::new(),
        };
        for entry in visible {
            match entry {
                Entry::Post(post) if before.contains(&post.identifier) => {
                    sections.ancestors.push(post);
                }
                Entry::Post(post) if sections.focal.is_none() && self.is_focal(&post) => {
                    sections.focal = Some(post);
                }
                Entry::Post(post) => sections.replies.push(post),
                other => sections.others.push(other),
            }
        }
        sections
    }

    fn is_focal(&self, entry: &PostEntry) -> bool {
        &entry.post.identifier == self.focal
    }

    fn nest(
        &self,
        rows: &mut Vec<Row>,
        replies: Vec<PostEntry>,
        focal_row: Option<usize>,
        loaded: &HashMap<PostIdentifier, u32>,
    ) -> usize {
        let author = focal_row.map(|row| rows[row].entry.post.author.identifier.clone());
        let tree = Tree::new(&parents(&replies), |node| {
            author.as_ref() != Some(&replies[node].post.author.identifier)
        });
        let first = rows.len();
        let mut row_of: Vec<Option<usize>> = vec![None; replies.len()];
        let mut nodes: Vec<Option<PostEntry>> = replies.into_iter().map(Some).collect();
        let ordered: Vec<(Placed, PostEntry)> = tree
            .place()
            .into_iter()
            .filter_map(|placed| nodes[placed.node].take().map(|entry| (placed, entry)))
            .collect();
        let total = ordered.len();
        let mut folded = 0;
        for (position, (placed, entry)) in ordered.into_iter().enumerate() {
            if folded > 0 {
                folded -= 1;
                continue;
            }
            let is_collapsed =
                placed.replies > 0 && self.collapsed.contains(&entry.post.identifier);
            let has_more = placed.is_cut
                || entry.post.counts.replies
                    > loaded.get(&entry.post.identifier).copied().unwrap_or(0);
            let parent = tree.parent(placed.node).and_then(|parent| row_of[parent]);
            row_of[placed.node] = Some(rows.len());
            rows.push(Row {
                rails: placed.rails,
                replies: placed.replies,
                is_collapsed,
                has_more,
                ..Row::new(entry, parent.or(focal_row), first + position + 1)
            });
            if is_collapsed {
                folded = placed.replies;
            }
        }
        total
    }
}

fn follow(rows: &mut Vec<Row>, replies: Vec<PostEntry>, focal_row: Option<usize>) -> usize {
    let first = rows.len();
    let total = replies.len();
    let parents = parents(&replies);
    for (position, (entry, parent)) in replies.into_iter().zip(parents).enumerate() {
        let parent = parent.map(|parent| first + parent).or(focal_row);
        rows.push(Row::new(entry, parent, first + position + 1));
    }
    total
}

fn parents(replies: &[PostEntry]) -> Vec<Option<usize>> {
    let mut index: HashMap<&PostIdentifier, usize> = HashMap::new();
    for (position, entry) in replies.iter().enumerate() {
        index.entry(&entry.post.identifier).or_insert(position);
    }
    replies
        .iter()
        .enumerate()
        .map(|(position, entry)| {
            entry
                .reply_to
                .as_ref()
                .and_then(|parent| index.get(parent).copied())
                .filter(|&parent| parent != position)
        })
        .collect()
}

fn loaded_replies(store: &[Entry]) -> HashMap<PostIdentifier, u32> {
    let mut seen = HashSet::new();
    let mut loaded = HashMap::new();
    for entry in store.iter().filter_map(post_of) {
        if seen.insert(&entry.post.identifier)
            && let Some(parent) = &entry.reply_to
        {
            *loaded.entry(parent.clone()).or_insert(0) += 1;
        }
    }
    loaded
}

fn draw(rows: Vec<Row>, focal_row: Option<usize>) -> impl Iterator<Item = Entry> {
    let identifiers: Vec<EntryIdentifier> = rows
        .iter()
        .map(|row| row.entry.identifier.clone())
        .collect();
    let joins: Vec<(bool, bool)> = rows
        .iter()
        .enumerate()
        .map(|(position, row)| {
            let is_below_parent = position
                .checked_sub(1)
                .filter(|&above| row.parent == Some(above) && focal_row != Some(above))
                .is_some_and(|above| rows[above].rails.len() == row.rails.len());
            let is_above_reply = focal_row != Some(position)
                && rows
                    .get(position + 1)
                    .is_some_and(|below| below.parent == Some(position));
            (is_below_parent, is_above_reply)
        })
        .collect();
    rows.into_iter().zip(joins).enumerate().map(
        move |(position, (row, (has_line_above, has_line_below)))| {
            Entry::Post(PostEntry {
                line: Some(Line {
                    has_line_above,
                    has_line_below,
                    is_focal: focal_row == Some(position),
                    rails: row.rails,
                    parent: row.parent.map(|parent| identifiers[parent].clone()),
                    ordinal: row.ordinal,
                    replies: row.replies,
                    is_collapsed: row.is_collapsed,
                    has_more: row.has_more,
                }),
                ..row.entry
            })
        },
    )
}

fn post_of(entry: &Entry) -> Option<&PostEntry> {
    match entry {
        Entry::Post(post) => Some(post),
        _ => None,
    }
}

fn count(value: usize) -> u32 {
    u32::try_from(value).unwrap_or(u32::MAX)
}
