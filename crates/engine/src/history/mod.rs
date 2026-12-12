mod file;
#[cfg(test)]
mod tests;

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::SystemTime;

use basalt_model::{
    Author, EntryIdentifier, Fragment, Post, PostIdentifier, ProfileTab, SearchTab, Surface, Visit,
    VisitEntry,
};
use time::OffsetDateTime;

use crate::filter::visible;

pub use file::Unsaved;

pub const CAPACITY: usize = 500;
pub const TEXT_LIMIT: usize = 1_000;

pub struct History {
    path: PathBuf,
    visits: Option<Arc<Vec<VisitEntry>>>,
    revision: u64,
    saved_revision: u64,
}

impl History {
    pub fn open(folder: &Path) -> Self {
        Self {
            path: file::path(folder),
            visits: None,
            revision: 0,
            saved_revision: 0,
        }
    }

    pub fn load(&mut self) {
        self.loaded();
    }

    pub fn visits(&self) -> &[VisitEntry] {
        self.visits.as_deref().map_or(&[], Vec::as_slice)
    }

    pub fn record(&mut self, visit: Visit, visited_at: SystemTime) {
        let visit = stored(visit);
        let (identifier, surface) = place(&visit);
        let visits = self.loaded();
        let previous = visits
            .iter()
            .position(|entry| entry.identifier == identifier)
            .map(|position| visits.remove(position).visit);
        let visit = match (previous, visit) {
            (Some(article @ Visit::Article { .. }), Visit::Post { .. }) => article,
            (_, visit) => visit,
        };
        visits.insert(
            0,
            VisitEntry {
                identifier,
                visited_at: stamp(visited_at),
                surface,
                visit,
            },
        );
        visits.truncate(CAPACITY);
        self.revision += 1;
    }

    pub fn clear(&mut self) {
        self.visits = Some(Arc::default());
        self.revision += 1;
    }

    pub fn search(&self, query: &str) -> impl Iterator<Item = &VisitEntry> {
        let terms = query
            .split_whitespace()
            .map(str::to_lowercase)
            .collect::<Vec<_>>();
        self.visits().iter().filter(move |entry| {
            if terms.is_empty() {
                return true;
            }
            let text = searchable(&entry.visit);
            terms.iter().all(|term| text.contains(term.as_str()))
        })
    }

    pub fn post(&self, identifier: &PostIdentifier) -> Option<&Post> {
        self.visits().iter().find_map(|entry| match &entry.visit {
            Visit::Post { post } | Visit::Article { post, .. }
                if &post.identifier == identifier =>
            {
                Some(post)
            }
            _ => None,
        })
    }

    pub fn author(&self, handle: &str) -> Option<&Author> {
        self.visits().iter().find_map(|entry| match &entry.visit {
            Visit::Profile { author } if author.handle.eq_ignore_ascii_case(handle) => Some(author),
            _ => None,
        })
    }

    pub fn is_unsaved(&self) -> bool {
        self.revision != self.saved_revision
    }

    pub fn unsaved(&self) -> Option<Unsaved> {
        self.is_unsaved().then(|| Unsaved {
            revision: self.revision,
            path: self.path.clone(),
            visits: self.visits.clone().unwrap_or_default(),
        })
    }

    pub fn saved(&mut self, revision: u64) {
        self.saved_revision = self.saved_revision.max(revision);
    }

    fn loaded(&mut self) -> &mut Vec<VisitEntry> {
        Arc::make_mut(
            self.visits
                .get_or_insert_with(|| Arc::new(file::read(&self.path))),
        )
    }
}

fn place(visit: &Visit) -> (EntryIdentifier, Surface) {
    match visit {
        Visit::Post { post } | Visit::Article { post, .. } => (
            EntryIdentifier(format!("visit-post-{}", post.identifier.0)),
            Surface::Post {
                identifier: post.identifier.clone(),
            },
        ),
        Visit::Profile { author } => {
            let handle = author.handle.to_lowercase();
            (
                EntryIdentifier(format!("visit-profile-{handle}")),
                Surface::Profile {
                    handle,
                    tab: ProfileTab::Posts,
                },
            )
        }
        Visit::Search { query } => (
            EntryIdentifier(format!("visit-search-{}", query.to_lowercase())),
            Surface::Search {
                query: query.clone(),
                tab: SearchTab::Top,
            },
        ),
    }
}

fn stored(visit: Visit) -> Visit {
    match visit {
        Visit::Post { post } => Visit::Post { post: cap(post) },
        Visit::Article { post, parts } => Visit::Article {
            post: cap(post),
            parts,
        },
        Visit::Search { query } => Visit::Search {
            query: query.trim().to_string(),
        },
        profile @ Visit::Profile { .. } => profile,
    }
}

fn cap(mut post: Post) -> Post {
    post.text = shortened(post.text);
    if let Some(quote) = post.quote.as_deref_mut() {
        quote.quote = None;
        quote.text = shortened(std::mem::take(&mut quote.text));
    }
    post
}

fn shortened(fragments: Vec<Fragment>) -> Vec<Fragment> {
    let mut budget = TEXT_LIMIT;
    let mut kept = Vec::new();
    for fragment in fragments {
        let length = visible(&fragment).chars().count();
        if length <= budget {
            budget -= length;
            kept.push(fragment);
            continue;
        }
        if let Fragment::Text { text } = fragment {
            let start = text.chars().take(budget).collect::<String>();
            kept.push(Fragment::Text {
                text: format!("{}…", start.trim_end()),
            });
        }
        break;
    }
    kept
}

fn searchable(visit: &Visit) -> String {
    let mut parts = Vec::new();
    match visit {
        Visit::Post { post } | Visit::Article { post, .. } => {
            for post in std::iter::once(post).chain(post.quote.as_deref()) {
                parts.push(post.author.name.as_str());
                parts.push(post.author.handle.as_str());
                parts.extend(post.text.iter().map(visible));
            }
        }
        Visit::Profile { author } => {
            parts.push(author.name.as_str());
            parts.push(author.handle.as_str());
        }
        Visit::Search { query } => parts.push(query.as_str()),
    }
    parts.join(" ").to_lowercase()
}

pub(crate) fn stamp(time: SystemTime) -> String {
    let moment = OffsetDateTime::from(time);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        moment.year(),
        u8::from(moment.month()),
        moment.day(),
        moment.hour(),
        moment.minute(),
        moment.second()
    )
}
