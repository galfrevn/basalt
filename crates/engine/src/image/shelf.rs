use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::path::Path;
use std::time::SystemTime;

use super::key::Key;

struct Shelved {
    bytes: u64,
    used: u64,
}

#[derive(Default)]
pub(crate) struct Shelf {
    entries: HashMap<Key, Shelved>,
    recency: BTreeMap<u64, Key>,
    total: u64,
    clock: u64,
}

impl Shelf {
    pub(crate) fn load(folder: &Path) -> Self {
        let mut found: Vec<(SystemTime, Key, u64)> = Vec::new();
        for entry in fs::read_dir(folder).into_iter().flatten().flatten() {
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if Key::is_partial(&name) {
                fs::remove_file(entry.path()).ok();
                continue;
            }
            let Some(key) = Key::parse(&name) else {
                continue;
            };
            if let Ok(metadata) = entry.metadata() {
                let modified = metadata.modified().unwrap_or(SystemTime::UNIX_EPOCH);
                found.push((modified, key, metadata.len()));
            }
        }
        found.sort_by_key(|(modified, _, _)| *modified);
        let mut shelf = Self::default();
        for (_, key, bytes) in found {
            shelf.insert(key, bytes);
        }
        shelf
    }

    pub(crate) fn contains(&self, key: Key) -> bool {
        self.entries.contains_key(&key)
    }

    pub(crate) fn insert(&mut self, key: Key, bytes: u64) {
        self.remove(key);
        self.clock += 1;
        self.recency.insert(self.clock, key);
        self.entries.insert(
            key,
            Shelved {
                bytes,
                used: self.clock,
            },
        );
        self.total += bytes;
    }

    pub(crate) fn touch(&mut self, key: Key) {
        if let Some(shelved) = self.entries.get(&key) {
            let bytes = shelved.bytes;
            self.insert(key, bytes);
        }
    }

    pub(crate) fn remove(&mut self, key: Key) {
        if let Some(shelved) = self.entries.remove(&key) {
            self.recency.remove(&shelved.used);
            self.total -= shelved.bytes;
        }
    }

    pub(crate) fn evict(&mut self, budget: u64) -> Vec<Key> {
        let mut evicted = Vec::new();
        while self.total > budget {
            let Some((_, key)) = self.recency.pop_first() else {
                break;
            };
            if let Some(shelved) = self.entries.remove(&key) {
                self.total -= shelved.bytes;
            }
            evicted.push(key);
        }
        evicted
    }
}
