use basalt_model::{ActionKind, Post};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Facet {
    Like,
    Repost,
    Bookmark,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Wish {
    pub facet: Facet,
    pub is_wanted: bool,
}

impl Wish {
    pub fn of(kind: ActionKind) -> Option<Self> {
        let (facet, is_wanted) = match kind {
            ActionKind::Like => (Facet::Like, true),
            ActionKind::Unlike => (Facet::Like, false),
            ActionKind::Repost => (Facet::Repost, true),
            ActionKind::UndoRepost => (Facet::Repost, false),
            ActionKind::Bookmark => (Facet::Bookmark, true),
            ActionKind::RemoveBookmark => (Facet::Bookmark, false),
            ActionKind::Reply => return None,
        };
        Some(Self { facet, is_wanted })
    }

    pub fn is_shown(self, post: &Post) -> bool {
        let is_set = match self.facet {
            Facet::Like => post.is_liked,
            Facet::Repost => post.is_reposted,
            Facet::Bookmark => post.is_bookmarked,
        };
        is_set == self.is_wanted
    }

    pub fn show(self, post: &mut Post) {
        let Post {
            counts,
            is_liked,
            is_reposted,
            is_bookmarked,
            ..
        } = post;
        let (flag, count) = match self.facet {
            Facet::Like => (is_liked, &mut counts.likes),
            Facet::Repost => (is_reposted, &mut counts.reposts),
            Facet::Bookmark => (is_bookmarked, &mut counts.bookmarks),
        };
        if *flag == self.is_wanted {
            return;
        }
        *flag = self.is_wanted;
        *count = if self.is_wanted {
            count.saturating_add(1)
        } else {
            count.saturating_sub(1)
        };
    }
}
