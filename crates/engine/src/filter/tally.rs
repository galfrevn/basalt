use std::collections::HashSet;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use basalt_model::{EntryIdentifier, FilterCount, FilterRule, FilterTally};
use serde::{Deserialize, Serialize};

use crate::day;

const NAME: &str = "filters.json";
const VERSION: u32 = 1;
const WEEK: Duration = Duration::from_secs(6 * 24 * 60 * 60);
const COUNTED: usize = 8192;

pub struct Tally {
    path: PathBuf,
    days: Vec<Day>,
    counted: HashSet<EntryIdentifier>,
    is_unsaved: bool,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Day {
    day: String,
    counts: Vec<FilterCount>,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Stored {
    version: u32,
    days: Vec<Day>,
}

impl Tally {
    pub fn open(folder: &Path) -> Self {
        let path = folder.join(NAME);
        let days = fs::read_to_string(&path)
            .ok()
            .and_then(|content| serde_json::from_str::<Stored>(&content).ok())
            .filter(|stored| stored.version == VERSION)
            .map(|stored| stored.days)
            .unwrap_or_default();
        Self {
            path,
            days,
            counted: HashSet::new(),
            is_unsaved: false,
        }
    }

    pub fn record(&mut self, now: SystemTime, rule: FilterRule, entry: &EntryIdentifier) {
        if !self.counted.insert(entry.clone()) {
            return;
        }
        if self.counted.len() > COUNTED {
            self.counted.clear();
        }
        let today = day::of(now);
        let earliest = day::of(now - WEEK);
        self.days.retain(|day| day.day >= earliest);
        let day = match self.days.iter_mut().find(|day| day.day == today) {
            Some(day) => day,
            None => {
                self.days.push(Day {
                    day: today,
                    counts: Vec::new(),
                });
                self.days.last_mut().expect("the day was just added")
            }
        };
        match day.counts.iter_mut().find(|count| count.rule == rule) {
            Some(count) => count.count += 1,
            None => day.counts.push(FilterCount { rule, count: 1 }),
        }
        self.is_unsaved = true;
    }

    pub fn today(&self, now: SystemTime) -> u32 {
        let today = day::of(now);
        self.days
            .iter()
            .filter(|day| day.day == today)
            .flat_map(|day| &day.counts)
            .map(|count| count.count)
            .sum()
    }

    pub fn week(&self, now: SystemTime) -> FilterTally {
        let earliest = day::of(now - WEEK);
        let mut counts: Vec<FilterCount> = Vec::new();
        let mut total = 0;
        for day in self.days.iter().filter(|day| day.day >= earliest) {
            for count in &day.counts {
                total += count.count;
                match counts.iter_mut().find(|kept| kept.rule == count.rule) {
                    Some(kept) => kept.count += count.count,
                    None => counts.push(*count),
                }
            }
        }
        counts.sort_by_key(|count| {
            FilterRule::EVERY
                .iter()
                .position(|rule| rule == &count.rule)
                .unwrap_or(FilterRule::EVERY.len())
        });
        FilterTally { total, counts }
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
            days: self.days.clone(),
        })
        .map_err(io::Error::other)?;
        fs::write(&self.path, content)?;
        self.is_unsaved = false;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn moment(days: u64) -> SystemTime {
        SystemTime::UNIX_EPOCH + Duration::from_secs(1_800_000_000 + days * 24 * 60 * 60)
    }

    fn entry(name: &str) -> EntryIdentifier {
        EntryIdentifier(String::from(name))
    }

    #[test]
    fn the_same_post_is_counted_once_however_often_it_arrives() {
        let folder = tempfile::tempdir().unwrap();
        let mut tally = Tally::open(folder.path());
        tally.record(moment(0), FilterRule::Ads, &entry("first"));
        tally.record(moment(0), FilterRule::Ads, &entry("first"));
        assert_eq!(tally.week(moment(0)).total, 1);
    }

    #[test]
    fn the_week_adds_up_every_rule_and_reports_each_on_its_own() {
        let folder = tempfile::tempdir().unwrap();
        let mut tally = Tally::open(folder.path());
        tally.record(moment(0), FilterRule::Ads, &entry("first"));
        tally.record(moment(1), FilterRule::Ads, &entry("second"));
        tally.record(moment(2), FilterRule::Bait, &entry("third"));
        let week = tally.week(moment(2));
        assert_eq!(week.total, 3);
        assert_eq!(week.count(FilterRule::Ads), 2);
        assert_eq!(week.count(FilterRule::Bait), 1);
    }

    #[test]
    fn only_what_was_hidden_today_counts_towards_today() {
        let folder = tempfile::tempdir().unwrap();
        let mut tally = Tally::open(folder.path());
        tally.record(moment(0), FilterRule::Ads, &entry("first"));
        tally.record(moment(1), FilterRule::Bait, &entry("second"));
        tally.record(moment(1), FilterRule::Ads, &entry("third"));
        assert_eq!(tally.today(moment(1)), 2);
        assert_eq!(tally.today(moment(2)), 0);
    }

    #[test]
    fn a_post_hidden_more_than_a_week_ago_leaves_the_count() {
        let folder = tempfile::tempdir().unwrap();
        let mut tally = Tally::open(folder.path());
        tally.record(moment(0), FilterRule::Ads, &entry("first"));
        assert_eq!(tally.week(moment(6)).total, 1);
        assert_eq!(tally.week(moment(7)).total, 0);
    }

    #[test]
    fn the_counts_survive_reopening_the_app() {
        let folder = tempfile::tempdir().unwrap();
        let mut tally = Tally::open(folder.path());
        tally.record(moment(0), FilterRule::Words, &entry("first"));
        tally.save().expect("the counts are written");
        let reopened = Tally::open(folder.path());
        assert_eq!(reopened.week(moment(0)).count(FilterRule::Words), 1);
    }

    #[test]
    fn nothing_is_written_until_a_post_is_counted() {
        let folder = tempfile::tempdir().unwrap();
        let mut tally = Tally::open(folder.path());
        tally.save().expect("there is nothing to write");
        assert!(!folder.path().join(NAME).exists());
    }
}
