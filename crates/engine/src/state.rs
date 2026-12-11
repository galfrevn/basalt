use std::iter;
use std::path::PathBuf;

use basalt_model::{Feed, FeedStatus, PostIdentifier, Session, Snapshot};

use crate::feed::Store;
use crate::filter::Rules;
use crate::preferences::PreferencesFile;

pub struct State {
    pub session: Session,
    pub status: FeedStatus,
    pub store: Store,
    pub rules: Rules,
    pub preferences: PreferencesFile,
    pub generation: u64,
}

impl State {
    pub fn new(storage: PathBuf) -> Self {
        Self {
            session: Session::Starting,
            status: FeedStatus::Loading,
            store: Store::new(),
            rules: Rules::new(),
            preferences: PreferencesFile::open(storage),
            generation: 0,
        }
    }

    pub fn snapshot(&self) -> Snapshot {
        let mut entries = Vec::new();
        let mut filtered = Vec::new();
        for entry in self.store.entries() {
            match self.rules.apply(entry) {
                Some(hidden) => filtered.push(hidden),
                None => entries.push(entry.clone()),
            }
        }
        Snapshot {
            session: self.session,
            feed: Feed {
                status: self.status,
                entries,
                filtered,
            },
            preferences: self.preferences.current().clone(),
        }
    }

    pub fn permalink(&self, post: &PostIdentifier) -> Option<String> {
        self.store
            .entries()
            .iter()
            .flat_map(|entry| iter::once(&entry.post).chain(entry.post.quote.as_deref()))
            .find(|candidate| &candidate.identifier == post)
            .map(|found| found.permalink.clone())
    }
}
