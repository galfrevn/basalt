use std::collections::HashSet;

use basalt_model::{
    Author, AuthorIdentifier, Counts, Entry, EntryIdentifier, Line, Post, PostEntry, PostIdentifier,
};

use super::Outline;

const FOCAL: &str = "focal";

fn post(identifier: &str, author: &str, reply_to: Option<&str>) -> Entry {
    Entry::Post(PostEntry {
        identifier: EntryIdentifier(format!("entry-{identifier}")),
        post: Post {
            identifier: PostIdentifier(identifier.to_string()),
            author: Author {
                identifier: AuthorIdentifier(author.to_string()),
                name: author.to_string(),
                handle: author.to_string(),
                avatar: None,
                is_verified: false,
                joined_at: None,
            },
            created_at: String::new(),
            text: Vec::new(),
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
        },
        reply_to: reply_to.map(|parent| PostIdentifier(parent.to_string())),
        reposted_by: None,
        is_promoted: false,
        is_pinned: false,
        line: None,
    })
}

fn reply(identifier: &str, parent: &str) -> Entry {
    post(identifier, "guest", Some(parent))
}

fn counted(entry: Entry, replies: u32) -> Entry {
    let Entry::Post(mut post) = entry else {
        return entry;
    };
    post.post.counts.replies = replies;
    Entry::Post(post)
}

struct Reading {
    store: Vec<Entry>,
    hidden: Vec<&'static str>,
    collapsed: Vec<&'static str>,
    focal_position: Option<usize>,
    is_nested: bool,
}

impl Reading {
    fn of(store: Vec<Entry>) -> Self {
        Self {
            store,
            hidden: Vec::new(),
            collapsed: Vec::new(),
            focal_position: None,
            is_nested: true,
        }
    }

    fn rows(&self) -> Vec<(String, Line)> {
        let collapsed: HashSet<PostIdentifier> = self
            .collapsed
            .iter()
            .map(|identifier| PostIdentifier(identifier.to_string()))
            .collect();
        let visible = self
            .store
            .iter()
            .filter(|entry| {
                !self
                    .hidden
                    .iter()
                    .any(|hidden| entry.identifier().0 == format!("entry-{hidden}"))
            })
            .cloned()
            .collect();
        let focal = PostIdentifier(FOCAL.to_string());
        Outline {
            focal: &focal,
            focal_position: self.focal_position,
            collapsed: &collapsed,
            is_nested: self.is_nested,
        }
        .arrange(&self.store, visible)
        .into_iter()
        .map(|entry| match entry {
            Entry::Post(post) => (post.post.identifier.0, post.line.expect("a placed row")),
            _ => panic!("a conversation row is a post"),
        })
        .collect()
    }

    fn order(&self) -> Vec<(String, usize)> {
        self.rows()
            .into_iter()
            .map(|(identifier, line)| (identifier, line.rails.len()))
            .collect()
    }

    fn line(&self, identifier: &str) -> Line {
        self.rows()
            .into_iter()
            .find(|(candidate, _)| candidate == identifier)
            .map(|(_, line)| line)
            .unwrap_or_else(|| panic!("{identifier} is shown"))
    }
}

fn order(expected: &[(&str, usize)]) -> Vec<(String, usize)> {
    expected
        .iter()
        .map(|(identifier, level)| (identifier.to_string(), *level))
        .collect()
}

fn parent(identifier: &str) -> Option<EntryIdentifier> {
    Some(EntryIdentifier(format!("entry-{identifier}")))
}

fn branched() -> Vec<Entry> {
    vec![
        post("root", "elder", None),
        post(FOCAL, "author", Some("root")),
        reply("c", "b"),
        reply("b", "a"),
        reply("a", FOCAL),
        reply("e", "a"),
        reply("d", FOCAL),
    ]
}

#[test]
fn replies_nest_under_their_parents_even_when_a_reply_arrives_before_its_parent() {
    let reading = Reading::of(branched());
    assert_eq!(
        reading.order(),
        order(&[
            ("root", 0),
            (FOCAL, 0),
            ("a", 0),
            ("b", 1),
            ("c", 1),
            ("e", 1),
            ("d", 0),
        ])
    );
    assert_eq!(reading.line("c").parent, parent("b"));
    assert_eq!(reading.line("e").parent, parent("a"));
    assert_eq!(reading.line("a").parent, parent(FOCAL));
}

#[test]
fn a_reply_whose_parent_is_missing_hangs_under_the_focal_post() {
    let reading = Reading::of(vec![
        post(FOCAL, "author", None),
        reply("lost", "unloaded"),
        reply("near", FOCAL),
    ]);
    assert_eq!(
        reading.order(),
        order(&[(FOCAL, 0), ("lost", 0), ("near", 0)])
    );
    let lost = reading.line("lost");
    assert_eq!(lost.parent, parent(FOCAL));
    assert!(!lost.has_line_above);
}

#[test]
fn a_reply_to_a_filtered_post_hangs_under_the_focal_post() {
    let mut reading = Reading::of(vec![
        post(FOCAL, "author", None),
        reply("bait", FOCAL),
        reply("answer", "bait"),
    ]);
    reading.hidden = vec!["bait"];
    assert_eq!(reading.order(), order(&[(FOCAL, 0), ("answer", 0)]));
    assert_eq!(reading.line("answer").parent, parent(FOCAL));
}

#[test]
fn the_authors_own_replies_come_first_then_the_sites_order() {
    let reading = Reading::of(vec![
        post(FOCAL, "author", None),
        reply("first", FOCAL),
        post("own", "author", Some(FOCAL)),
        reply("second", FOCAL),
        post("later", "author", Some(FOCAL)),
        reply("under", "first"),
        post("answer", "author", Some("first")),
    ]);
    let shown: Vec<String> = reading
        .rows()
        .into_iter()
        .map(|(identifier, _)| identifier)
        .collect();
    assert_eq!(
        shown,
        [FOCAL, "own", "later", "first", "answer", "under", "second"]
    );
}

#[test]
fn lines_join_a_reply_to_the_parent_directly_above_but_never_to_the_focal_post() {
    let reading = Reading::of(vec![
        post("root", "elder", None),
        post("middle", "elder", Some("root")),
        post(FOCAL, "author", Some("middle")),
        reply("a", FOCAL),
        reply("b", "a"),
        reply("c", FOCAL),
    ]);
    let joins: Vec<(String, bool, bool)> = reading
        .rows()
        .into_iter()
        .map(|(identifier, line)| (identifier, line.has_line_above, line.has_line_below))
        .collect();
    assert_eq!(
        joins,
        [
            ("root".to_string(), false, true),
            ("middle".to_string(), true, true),
            (FOCAL.to_string(), true, false),
            ("a".to_string(), false, true),
            ("b".to_string(), true, false),
            ("c".to_string(), false, false),
        ]
    );
    assert!(reading.line(FOCAL).is_focal);
    assert_eq!(reading.line(FOCAL).parent, parent("middle"));
}

#[test]
fn a_branching_reply_draws_its_line_down_into_its_indented_replies() {
    let reading = Reading::of(branched());
    let a = reading.line("a");
    let b = reading.line("b");
    assert!(a.has_line_below);
    assert!(!b.has_line_above);
    assert!(reading.line("c").has_line_above);
}

#[test]
fn a_rail_runs_past_every_reply_of_a_branch_but_its_last() {
    let reading = Reading::of(branched());
    assert_eq!(reading.line("b").rails, [true]);
    assert_eq!(reading.line("c").rails, [true]);
    assert_eq!(reading.line("e").rails, [false]);
    assert!(reading.line("d").rails.is_empty());
}

#[test]
fn collapsing_a_reply_hides_its_branch_and_keeps_every_ordinal() {
    let open = Reading::of(branched());
    let mut folded = Reading::of(branched());
    folded.collapsed = vec!["a"];
    assert_eq!(
        folded.order(),
        order(&[("root", 0), (FOCAL, 0), ("a", 0), ("d", 0)])
    );
    let a = folded.line("a");
    assert!(a.is_collapsed);
    assert_eq!(a.replies, 3);
    assert!(!a.has_line_below);
    assert_eq!(folded.line("d").ordinal, open.line("d").ordinal);
    assert_eq!(folded.line("d").ordinal, 7);
    assert_eq!(folded.line(FOCAL).replies, 5);
    assert_eq!(open.line(FOCAL).replies, 5);
}

#[test]
fn folding_a_branch_leaves_every_other_shown_row_exactly_as_it_was() {
    let open = Reading::of(branched()).rows();
    let mut folded = Reading::of(branched());
    folded.collapsed = vec!["b"];
    for (identifier, line) in folded.rows() {
        let before = open
            .iter()
            .find(|(candidate, _)| *candidate == identifier)
            .map(|(_, line)| line.clone());
        if identifier == "b" {
            assert_ne!(Some(line), before);
        } else {
            assert_eq!(Some(line), before, "{identifier} changed");
        }
    }
}

#[test]
fn opening_a_branch_keeps_a_folded_branch_inside_it_folded() {
    let mut reading = Reading::of(branched());
    reading.collapsed = vec!["a", "b"];
    assert_eq!(
        reading.order(),
        order(&[("root", 0), (FOCAL, 0), ("a", 0), ("d", 0)])
    );
    reading.collapsed = vec!["b"];
    assert_eq!(
        reading.order(),
        order(&[
            ("root", 0),
            (FOCAL, 0),
            ("a", 0),
            ("b", 1),
            ("e", 1),
            ("d", 0),
        ])
    );
    assert!(reading.line("b").is_collapsed);
}

#[test]
fn collapsing_a_reply_without_replies_changes_nothing() {
    let open = Reading::of(branched());
    let mut folded = Reading::of(branched());
    folded.collapsed = vec!["d"];
    assert_eq!(folded.rows(), open.rows());
}

#[test]
fn replies_past_the_deepest_level_are_left_for_their_own_conversation() {
    let mut store = vec![post(FOCAL, "author", None), reply("n0", FOCAL)];
    for depth in 1..=5 {
        let parent = format!("n{}", depth - 1);
        store.push(reply(&format!("n{depth}"), &parent));
        store.push(reply(&format!("m{depth}"), &parent));
    }
    let reading = Reading::of(store);
    let shown: Vec<String> = reading
        .rows()
        .into_iter()
        .map(|(identifier, _)| identifier)
        .collect();
    assert!(!shown.contains(&"n5".to_string()));
    assert!(!shown.contains(&"m5".to_string()));
    let deepest = reading.line("n4");
    assert_eq!(deepest.rails, [true, true, true, true]);
    assert!(deepest.has_more);
    assert_eq!(deepest.replies, 0);
    assert!(!deepest.has_line_below);
    assert_eq!(reading.line("n3").replies, 2);
    assert!(!reading.line("n3").has_more);
}

#[test]
fn a_single_reply_chain_past_the_deepest_level_stays_in_place() {
    let mut store = vec![post(FOCAL, "author", None), reply("n0", FOCAL)];
    for depth in 1..=8 {
        store.push(reply(&format!("n{depth}"), &format!("n{}", depth - 1)));
    }
    store.push(reply("m1", "n0"));
    let reading = Reading::of(store);
    assert_eq!(reading.line("n8").rails, [true]);
    assert!(reading.line("n8").has_line_above);
}

#[test]
fn a_reply_with_replies_that_are_not_loaded_has_more() {
    let reading = Reading::of(vec![
        post(FOCAL, "author", None),
        counted(reply("busy", FOCAL), 3),
        reply("one", "busy"),
        counted(reply("quiet", FOCAL), 1),
        reply("only", "quiet"),
    ]);
    assert!(reading.line("busy").has_more);
    assert!(!reading.line("quiet").has_more);
}

#[test]
fn a_filtered_reply_counts_as_loaded() {
    let mut reading = Reading::of(vec![
        post(FOCAL, "author", None),
        counted(reply("parent", FOCAL), 2),
        reply("kept", "parent"),
        reply("bait", "parent"),
    ]);
    reading.hidden = vec!["bait"];
    assert!(!reading.line("parent").has_more);
}

#[test]
fn a_cycle_of_replies_still_shows_every_reply_once() {
    let reading = Reading::of(vec![
        post(FOCAL, "author", None),
        reply("x", "y"),
        reply("y", "x"),
    ]);
    assert_eq!(reading.order(), order(&[(FOCAL, 0), ("x", 0), ("y", 0)]));
    assert_eq!(reading.line("x").parent, parent(FOCAL));
    assert_eq!(reading.line("y").parent, parent("x"));
}

#[test]
fn with_nesting_off_replies_keep_the_sites_order_and_join_only_neighbours() {
    let mut reading = Reading::of(vec![
        post(FOCAL, "author", None),
        reply("c", "b"),
        reply("a", FOCAL),
        reply("b", "a"),
        reply("d", "c"),
    ]);
    reading.is_nested = false;
    reading.collapsed = vec!["a"];
    assert_eq!(
        reading.order(),
        order(&[(FOCAL, 0), ("c", 0), ("a", 0), ("b", 0), ("d", 0)])
    );
    assert!(reading.line("a").has_line_below);
    assert!(reading.line("b").has_line_above);
    assert!(!reading.line("c").has_line_above);
    assert!(!reading.line("c").has_line_below);
    assert_eq!(reading.line("c").parent, parent("b"));
    assert!(!reading.line("a").is_collapsed);
    assert_eq!(reading.line("a").replies, 0);
    assert_eq!(reading.line(FOCAL).replies, 4);
}

#[test]
fn the_requested_post_is_focal_even_when_another_top_level_post_follows() {
    let reading = Reading::of(vec![
        post("root", "elder", None),
        post(FOCAL, "author", Some("root")),
        post("sibling", "elder", Some("root")),
    ]);
    let focal: Vec<String> = reading
        .rows()
        .into_iter()
        .filter(|(_, line)| line.is_focal)
        .map(|(identifier, _)| identifier)
        .collect();
    assert_eq!(focal, [FOCAL]);
    assert_eq!(reading.line("sibling").ordinal, 3);
}

#[test]
fn an_unavailable_focal_post_leaves_ancestors_unmarked_and_replies_at_the_top() {
    let mut reading = Reading::of(vec![
        post("root", "elder", None),
        post("middle", "elder", Some("root")),
        reply("a", FOCAL),
        reply("b", "a"),
    ]);
    reading.focal_position = Some(2);
    assert!(reading.rows().iter().all(|(_, line)| !line.is_focal));
    assert!(!reading.line("middle").has_line_below);
    assert_eq!(reading.line("a").parent, None);
    assert!(reading.line("a").rails.is_empty());
    assert_eq!(reading.line("b").parent, parent("a"));
}
