use basalt_model::{Action, ActionKind, Entry, Post, Visit};

const REPLY_LIMIT: usize = 280;

pub fn apply(post: &mut Post, kind: ActionKind) {
    let Post {
        counts,
        is_liked,
        is_reposted,
        is_bookmarked,
        ..
    } = post;
    match kind {
        ActionKind::Like => mark(is_liked, &mut counts.likes, true),
        ActionKind::Unlike => mark(is_liked, &mut counts.likes, false),
        ActionKind::Repost => mark(is_reposted, &mut counts.reposts, true),
        ActionKind::UndoRepost => mark(is_reposted, &mut counts.reposts, false),
        ActionKind::Bookmark => mark(is_bookmarked, &mut counts.bookmarks, true),
        ActionKind::RemoveBookmark => mark(is_bookmarked, &mut counts.bookmarks, false),
        ActionKind::Reply => {}
    }
}

fn mark(flag: &mut bool, count: &mut u32, is_wanted: bool) {
    if *flag == is_wanted {
        return;
    }
    *flag = is_wanted;
    *count = if is_wanted {
        count.saturating_add(1)
    } else {
        count.saturating_sub(1)
    };
}

pub fn inverse(kind: ActionKind) -> ActionKind {
    match kind {
        ActionKind::Like => ActionKind::Unlike,
        ActionKind::Unlike => ActionKind::Like,
        ActionKind::Repost => ActionKind::UndoRepost,
        ActionKind::UndoRepost => ActionKind::Repost,
        ActionKind::Bookmark => ActionKind::RemoveBookmark,
        ActionKind::RemoveBookmark => ActionKind::Bookmark,
        ActionKind::Reply => ActionKind::Reply,
    }
}

pub fn is_sendable(action: &Action) -> bool {
    match action {
        Action::Reply { text, .. } => {
            let length = text.trim().chars().count();
            length > 0 && length <= REPLY_LIMIT
        }
        _ => true,
    }
}

pub fn each_post(entry: &mut Entry, visit: &mut impl FnMut(&mut Post)) {
    let post = match entry {
        Entry::Post(entry) => Some(&mut entry.post),
        Entry::Notification(entry) => entry.notification.post.as_mut(),
        Entry::Visit(entry) => match &mut entry.visit {
            Visit::Post { post } | Visit::Article { post, .. } => Some(post),
            Visit::Profile { .. } | Visit::Search { .. } => None,
        },
        Entry::Person(_) | Entry::List(_) => None,
    };
    let Some(post) = post else {
        return;
    };
    visit(post);
    if let Some(quote) = post.quote.as_deref_mut() {
        visit(quote);
    }
}

#[cfg(test)]
mod tests {
    use basalt_model::PostIdentifier;

    use super::*;
    use crate::feed::tests::{make_entry, make_post};

    #[test]
    fn a_like_fills_the_flag_and_adds_one_to_the_count_only_once() {
        let mut post = make_post("1");
        post.counts.likes = 4;
        apply(&mut post, ActionKind::Like);
        apply(&mut post, ActionKind::Like);
        assert!(post.is_liked);
        assert_eq!(post.counts.likes, 5);
    }

    #[test]
    fn the_inverse_of_each_action_restores_the_post() {
        for kind in [
            ActionKind::Like,
            ActionKind::Unlike,
            ActionKind::Repost,
            ActionKind::UndoRepost,
            ActionKind::Bookmark,
            ActionKind::RemoveBookmark,
        ] {
            let mut post = make_post("1");
            post.counts.likes = 3;
            post.counts.reposts = 3;
            post.counts.bookmarks = 3;
            if matches!(
                kind,
                ActionKind::Unlike | ActionKind::UndoRepost | ActionKind::RemoveBookmark
            ) {
                apply(&mut post, inverse(kind));
            }
            let before = post.clone();
            apply(&mut post, kind);
            assert_ne!(post, before, "{kind:?} changes the post");
            apply(&mut post, inverse(kind));
            assert_eq!(post, before, "{kind:?} is undone by its inverse");
        }
    }

    #[test]
    fn a_post_already_in_the_wanted_state_keeps_its_count() {
        let mut post = make_post("1");
        post.is_reposted = true;
        post.counts.reposts = 2;
        apply(&mut post, ActionKind::Repost);
        assert_eq!(post.counts.reposts, 2);
        apply(&mut post, ActionKind::RemoveBookmark);
        assert_eq!(post.counts.bookmarks, 0);
    }

    #[test]
    fn a_reply_needs_text_within_the_limit() {
        let reply = |text: &str| Action::Reply {
            identifier: PostIdentifier(String::from("1")),
            text: String::from(text),
        };
        assert!(is_sendable(&reply("calm")));
        assert!(!is_sendable(&reply("   ")));
        assert!(is_sendable(&reply(&"é".repeat(REPLY_LIMIT))));
        assert!(!is_sendable(&reply(&"a".repeat(REPLY_LIMIT + 1))));
    }

    #[test]
    fn a_quoted_post_is_visited_with_the_post_that_quotes_it() {
        let mut entry = make_entry("outer");
        if let Entry::Post(post) = &mut entry {
            post.post.quote = Some(Box::new(make_post("inner")));
        }
        let mut visited = Vec::new();
        each_post(&mut entry, &mut |post| {
            visited.push(post.identifier.0.clone())
        });
        assert_eq!(visited, ["outer", "inner"]);
    }
}
