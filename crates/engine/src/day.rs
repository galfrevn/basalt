use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use basalt_model::{DayCounters, EntryIdentifier};
use serde::{Deserialize, Serialize};

use crate::history::stamp;

const NAME: &str = "reading.json";
const VERSION: u32 = 1;
const LENGTH: usize = "2026-01-01".len();
const GRACE: Duration = Duration::from_secs(60);
const READ: usize = 20_000;
const MINUTE: u64 = 60;

pub fn of(now: SystemTime) -> String {
    let mut moment = stamp(now);
    moment.truncate(LENGTH);
    moment
}

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Day {
    day: String,
    seconds: u64,
    read: HashSet<EntryIdentifier>,
    saved: u32,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Stored {
    version: u32,
    day: Day,
}

pub struct Counters {
    path: PathBuf,
    day: Day,
    moved_at: Option<SystemTime>,
    is_unsaved: bool,
}

impl Counters {
    pub fn open(folder: &Path) -> Self {
        let path = folder.join(NAME);
        let day = fs::read_to_string(&path)
            .ok()
            .and_then(|content| serde_json::from_str::<Stored>(&content).ok())
            .filter(|stored| stored.version == VERSION)
            .map(|stored| stored.day)
            .unwrap_or_default();
        Self {
            path,
            day,
            moved_at: None,
            is_unsaved: false,
        }
    }

    pub fn active(&mut self, now: SystemTime) {
        self.turn(now);
        if let Some(moved_at) = self.moved_at
            && let Ok(elapsed) = now.duration_since(moved_at)
        {
            self.day.seconds += elapsed.min(GRACE).as_secs();
            self.is_unsaved = true;
        }
        self.moved_at = Some(now);
    }

    pub fn saw(&mut self, now: SystemTime, entries: impl IntoIterator<Item = EntryIdentifier>) {
        self.turn(now);
        for entry in entries {
            if self.day.read.len() >= READ {
                break;
            }
            self.is_unsaved |= self.day.read.insert(entry);
        }
    }

    pub fn saved(&mut self, now: SystemTime) {
        self.turn(now);
        self.day.saved += 1;
        self.is_unsaved = true;
    }

    pub fn today(&self, now: SystemTime) -> DayCounters {
        if self.day.day != of(now) {
            return DayCounters::default();
        }
        DayCounters {
            reading_minutes: u32::try_from(self.day.seconds / MINUTE).unwrap_or(u32::MAX),
            posts_read: u32::try_from(self.day.read.len()).unwrap_or(u32::MAX),
            filtered: 0,
            saved: self.day.saved,
        }
    }

    pub fn save(&mut self) -> io::Result<()> {
        if !self.is_unsaved {
            return Ok(());
        }
        if let Some(folder) = self.path.parent() {
            fs::create_dir_all(folder)?;
        }
        let content = serde_json::to_string(&Stored {
            version: VERSION,
            day: Day {
                day: self.day.day.clone(),
                seconds: self.day.seconds,
                read: self.day.read.clone(),
                saved: self.day.saved,
            },
        })
        .map_err(io::Error::other)?;
        fs::write(&self.path, content)?;
        self.is_unsaved = false;
        Ok(())
    }

    fn turn(&mut self, now: SystemTime) {
        let today = of(now);
        if self.day.day == today {
            return;
        }
        self.day = Day {
            day: today,
            ..Day::default()
        };
        self.moved_at = None;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn moment(days: u64, seconds: u64) -> SystemTime {
        SystemTime::UNIX_EPOCH + Duration::from_secs(1_800_000_000 + days * 24 * 60 * 60 + seconds)
    }

    fn entry(name: &str) -> EntryIdentifier {
        EntryIdentifier(String::from(name))
    }

    #[test]
    fn reading_time_adds_up_the_gaps_between_signs_of_a_reader() {
        let folder = tempfile::tempdir().unwrap();
        let mut counters = Counters::open(folder.path());
        counters.active(moment(0, 0));
        counters.active(moment(0, 30));
        counters.active(moment(0, 60));
        assert_eq!(counters.today(moment(0, 60)).reading_minutes, 1);
    }

    #[test]
    fn a_reader_who_walks_away_stops_counting_after_the_grace_period() {
        let folder = tempfile::tempdir().unwrap();
        let mut counters = Counters::open(folder.path());
        counters.active(moment(0, 0));
        counters.active(moment(0, 3600));
        assert_eq!(counters.today(moment(0, 3600)).reading_minutes, 1);
    }

    #[test]
    fn the_same_post_counts_once_however_often_it_is_on_screen() {
        let folder = tempfile::tempdir().unwrap();
        let mut counters = Counters::open(folder.path());
        counters.saw(moment(0, 0), [entry("first"), entry("second")]);
        counters.saw(moment(0, 10), [entry("second"), entry("third")]);
        assert_eq!(counters.today(moment(0, 10)).posts_read, 3);
    }

    #[test]
    fn every_post_the_reader_saves_adds_to_the_day() {
        let folder = tempfile::tempdir().unwrap();
        let mut counters = Counters::open(folder.path());
        counters.saved(moment(0, 0));
        counters.saved(moment(0, 5));
        assert_eq!(counters.today(moment(0, 5)).saved, 2);
    }

    #[test]
    fn a_new_day_starts_from_nothing() {
        let folder = tempfile::tempdir().unwrap();
        let mut counters = Counters::open(folder.path());
        counters.active(moment(0, 0));
        counters.active(moment(0, 60));
        counters.saw(moment(0, 60), [entry("first")]);
        counters.saved(moment(0, 60));
        assert_eq!(counters.today(moment(1, 0)), DayCounters::default());
        counters.saw(moment(1, 0), [entry("second")]);
        assert_eq!(counters.today(moment(1, 0)).posts_read, 1);
        assert_eq!(counters.today(moment(1, 0)).saved, 0);
    }

    #[test]
    fn the_counters_survive_reopening_the_app() {
        let folder = tempfile::tempdir().unwrap();
        let mut counters = Counters::open(folder.path());
        counters.active(moment(0, 0));
        counters.active(moment(0, 120));
        counters.saw(moment(0, 120), [entry("first")]);
        counters.saved(moment(0, 120));
        counters.save().expect("the counters are written");
        let reopened = Counters::open(folder.path());
        let today = reopened.today(moment(0, 200));
        assert_eq!(today.reading_minutes, 1);
        assert_eq!(today.posts_read, 1);
        assert_eq!(today.saved, 1);
    }

    #[test]
    fn nothing_is_written_until_something_is_counted() {
        let folder = tempfile::tempdir().unwrap();
        let mut counters = Counters::open(folder.path());
        counters.active(moment(0, 0));
        counters.save().expect("there is nothing to write");
        assert!(!folder.path().join(NAME).exists());
    }
}
