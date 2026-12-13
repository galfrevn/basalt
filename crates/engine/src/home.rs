use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use basalt_model::{Entry, EntryIdentifier, HomeTab};
use serde::{Deserialize, Serialize};

const VERSION: u32 = 1;
const CAPACITY: usize = 40;
const LEAD: usize = 10;

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Saved {
    version: u32,
    for_you: Vec<Entry>,
    following: Vec<Entry>,
    #[serde(default)]
    saved_at: Option<u64>,
}

impl Saved {
    fn entries_mut(&mut self, tab: HomeTab) -> &mut Vec<Entry> {
        match tab {
            HomeTab::ForYou => &mut self.for_you,
            HomeTab::Following => &mut self.following,
        }
    }
}

pub struct HomeFile {
    path: PathBuf,
    persisted: Saved,
    generation: u64,
}

impl HomeFile {
    pub fn open(folder: &Path) -> Self {
        let path = folder.join("home.json");
        let persisted = read(&path).unwrap_or_default();
        Self {
            path,
            persisted,
            generation: 0,
        }
    }

    pub fn saved_at(&self) -> Option<SystemTime> {
        self.persisted
            .saved_at
            .map(|seconds| SystemTime::UNIX_EPOCH + Duration::from_secs(seconds))
    }

    pub fn entries(&self, tab: HomeTab) -> &[Entry] {
        match tab {
            HomeTab::ForYou => &self.persisted.for_you,
            HomeTab::Following => &self.persisted.following,
        }
    }

    pub fn save(
        &mut self,
        generation: u64,
        saved_at: Option<u64>,
        windows: Vec<(HomeTab, Vec<Entry>)>,
    ) -> io::Result<bool> {
        if generation < self.generation {
            return Ok(false);
        }
        self.generation = generation;
        let mut next = self.persisted.clone();
        for (tab, entries) in windows {
            *next.entries_mut(tab) = entries;
        }
        next.version = VERSION;
        if next == self.persisted {
            return Ok(false);
        }
        next.saved_at = saved_at;
        write(&self.path, &next)?;
        self.persisted = next;
        Ok(true)
    }

    pub fn forget(&mut self, generation: u64) -> io::Result<()> {
        self.generation = generation;
        self.persisted = Saved::default();
        match fs::remove_file(&self.path) {
            Err(failure) if failure.kind() != io::ErrorKind::NotFound => Err(failure),
            _ => Ok(()),
        }
    }
}

pub fn window(entries: &[Entry], anchor: Option<&EntryIdentifier>) -> Vec<Entry> {
    let position = anchor
        .and_then(|anchor| {
            entries
                .iter()
                .position(|entry| entry.identifier() == anchor)
        })
        .unwrap_or(0);
    entries
        .iter()
        .skip(position.saturating_sub(LEAD))
        .take(CAPACITY)
        .cloned()
        .collect()
}

fn read(path: &Path) -> Option<Saved> {
    let content = fs::read(path).ok()?;
    let saved: Saved = serde_json::from_slice(&content).ok()?;
    (saved.version == VERSION).then_some(saved)
}

fn write(path: &Path, saved: &Saved) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let content = serde_json::to_vec(saved).map_err(io::Error::other)?;
    let partial = path.with_extension("partial");
    fs::write(&partial, content)?;
    fs::rename(&partial, path)
}

#[cfg(test)]
mod tests {
    use basalt_model::{
        Author, AuthorIdentifier, Counts, EntryIdentifier, Fragment, Media, Photo, Post, PostEntry,
        PostIdentifier,
    };

    use super::*;

    fn entry(identifier: &str) -> Entry {
        let author = Author {
            identifier: AuthorIdentifier(String::from("author")),
            name: String::from("Author"),
            handle: String::from("author"),
            avatar: Some(String::from("https://example.com/avatar.jpg")),
            is_verified: true,
            joined_at: None,
        };
        let post = Post {
            identifier: PostIdentifier(identifier.to_string()),
            author: author.clone(),
            created_at: String::from("2026-12-01T10:00:00Z"),
            text: vec![
                Fragment::Text {
                    text: String::from("A post with a link "),
                },
                Fragment::Link {
                    label: String::from("example.com"),
                    target: String::from("https://example.com/article"),
                },
            ],
            media: vec![Media::Photo(Photo {
                source: String::from("https://example.com/photo.jpg"),
                original: String::from("https://example.com/photo-original.jpg"),
                width: 1200,
                height: 800,
                description: Some(String::from("A described photo")),
            })],
            preview: None,
            counts: Counts {
                replies: 3,
                reposts: 5,
                quotes: 1,
                likes: 42,
                bookmarks: 2,
                views: Some(1200),
            },
            quote: None,
            is_quote_unavailable: false,
            poll: None,
            language: None,
            is_sensitive: false,
            permalink: format!("https://example.com/post/{identifier}"),
            is_liked: true,
            is_reposted: false,
            is_bookmarked: true,
        };
        Entry::Post(PostEntry {
            reply_to: None,
            identifier: EntryIdentifier(identifier.to_string()),
            post: Post {
                quote: Some(Box::new(post.clone())),
                is_quote_unavailable: false,
                poll: None,
                language: None,
                is_sensitive: false,
                ..post
            },
            reposted_by: Some(author),
            is_promoted: false,
            is_pinned: false,
            line: None,
        })
    }

    fn entries(identifiers: &[&str]) -> Vec<Entry> {
        identifiers
            .iter()
            .map(|identifier| entry(identifier))
            .collect()
    }

    fn identifiers(entries: &[Entry]) -> Vec<&str> {
        entries
            .iter()
            .map(|entry| entry.identifier().0.as_str())
            .collect()
    }

    #[test]
    fn the_window_starts_a_few_rows_above_the_reader_and_keeps_forty_rows() {
        let feed: Vec<Entry> = (0..100).map(|index| entry(&index.to_string())).collect();
        let anchor = EntryIdentifier(String::from("50"));
        let window = window(&feed, Some(&anchor));
        assert_eq!(window.len(), 40);
        assert_eq!(identifiers(&window)[0], "40");
        assert_eq!(identifiers(&window)[39], "79");
    }

    #[test]
    fn the_window_falls_back_to_the_top_without_a_row_to_follow() {
        let feed: Vec<Entry> = (0..50).map(|index| entry(&index.to_string())).collect();
        let missing = EntryIdentifier(String::from("missing"));
        for anchor in [None, Some(&missing)] {
            let window = window(&feed, anchor);
            assert_eq!(identifiers(&window)[0], "0");
            assert_eq!(window.len(), 40);
        }
        let near = EntryIdentifier(String::from("4"));
        assert_eq!(identifiers(&window(&feed, Some(&near)))[0], "0");
    }

    #[test]
    fn a_saved_home_comes_back_the_same_for_each_tab() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = HomeFile::open(folder.path());
        assert!(
            file.save(
                0,
                None,
                vec![
                    (HomeTab::ForYou, entries(&["1", "2"])),
                    (HomeTab::Following, entries(&["3"])),
                ],
            )
            .unwrap()
        );
        let reopened = HomeFile::open(folder.path());
        assert_eq!(reopened.entries(HomeTab::ForYou), entries(&["1", "2"]));
        assert_eq!(reopened.entries(HomeTab::Following), entries(&["3"]));
    }

    #[test]
    fn a_tab_without_a_window_keeps_what_was_saved_for_it() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = HomeFile::open(folder.path());
        file.save(0, None, vec![(HomeTab::Following, entries(&["3"]))])
            .unwrap();
        file.save(0, None, vec![(HomeTab::ForYou, entries(&["1"]))])
            .unwrap();
        let reopened = HomeFile::open(folder.path());
        assert_eq!(reopened.entries(HomeTab::ForYou), entries(&["1"]));
        assert_eq!(reopened.entries(HomeTab::Following), entries(&["3"]));
    }

    #[test]
    fn a_saved_home_remembers_when_it_was_saved() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = HomeFile::open(folder.path());
        assert!(file.saved_at().is_none());
        file.save(
            0,
            Some(1_700_000_000),
            vec![(HomeTab::ForYou, entries(&["1"]))],
        )
        .unwrap();
        let reopened = HomeFile::open(folder.path());
        assert_eq!(
            reopened.saved_at(),
            Some(SystemTime::UNIX_EPOCH + Duration::from_secs(1_700_000_000))
        );
    }

    #[test]
    fn an_unchanged_home_is_not_written_again() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = HomeFile::open(folder.path());
        assert!(
            file.save(0, None, vec![(HomeTab::ForYou, entries(&["1"]))])
                .unwrap()
        );
        assert!(
            !file
                .save(0, None, vec![(HomeTab::ForYou, entries(&["1"]))])
                .unwrap()
        );
    }

    #[test]
    fn a_corrupt_or_older_file_is_ignored() {
        let folder = tempfile::tempdir().unwrap();
        for content in [
            r#"{"version":1,"forYou":[{"kind":"post""#,
            r#"{"version":0,"forYou":[],"following":[]}"#,
            "not a saved home",
        ] {
            fs::write(folder.path().join("home.json"), content).unwrap();
            let file = HomeFile::open(folder.path());
            assert!(file.entries(HomeTab::ForYou).is_empty());
            assert!(file.entries(HomeTab::Following).is_empty());
        }
    }

    #[test]
    fn a_partial_write_left_behind_does_not_replace_the_saved_home() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = HomeFile::open(folder.path());
        file.save(0, None, vec![(HomeTab::ForYou, entries(&["1"]))])
            .unwrap();
        fs::write(folder.path().join("home.partial"), "{").unwrap();
        assert_eq!(
            HomeFile::open(folder.path()).entries(HomeTab::ForYou),
            entries(&["1"])
        );
        file.save(0, None, vec![(HomeTab::ForYou, entries(&["2"]))])
            .unwrap();
        assert_eq!(
            HomeFile::open(folder.path()).entries(HomeTab::ForYou),
            entries(&["2"])
        );
    }

    #[test]
    fn forgetting_deletes_the_file_and_refuses_saves_from_before() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = HomeFile::open(folder.path());
        file.save(0, None, vec![(HomeTab::ForYou, entries(&["1"]))])
            .unwrap();
        file.forget(1).unwrap();
        assert!(!folder.path().join("home.json").exists());
        assert!(
            !file
                .save(0, None, vec![(HomeTab::ForYou, entries(&["1"]))])
                .unwrap()
        );
        assert!(!folder.path().join("home.json").exists());
        assert!(
            file.save(1, None, vec![(HomeTab::ForYou, entries(&["2"]))])
                .unwrap()
        );
        assert_eq!(
            HomeFile::open(folder.path()).entries(HomeTab::ForYou),
            entries(&["2"])
        );
    }

    #[test]
    fn a_save_from_a_later_session_is_kept_and_older_ones_are_refused_after_it() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = HomeFile::open(folder.path());
        assert!(
            file.save(2, None, vec![(HomeTab::ForYou, entries(&["1"]))])
                .unwrap()
        );
        assert!(
            !file
                .save(1, None, vec![(HomeTab::ForYou, entries(&["0"]))])
                .unwrap()
        );
        assert_eq!(
            HomeFile::open(folder.path()).entries(HomeTab::ForYou),
            entries(&["1"])
        );
    }
}
