use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;

use basalt_model::VisitEntry;
use serde::{Deserialize, Serialize};

use super::CAPACITY;

const VERSION: u32 = 1;
const NAME: &str = "history.json";
const PARTIAL: &str = "history.partial";

pub struct Unsaved {
    pub revision: u64,
    pub path: PathBuf,
    pub visits: Arc<Vec<VisitEntry>>,
}

impl Unsaved {
    pub fn write(&self) -> io::Result<usize> {
        let content = serde_json::to_vec(&Written {
            version: VERSION,
            visits: &self.visits,
        })?;
        let folder = self
            .path
            .parent()
            .ok_or_else(|| io::Error::other("the history has no folder"))?;
        fs::create_dir_all(folder)?;
        let partial = folder.join(PARTIAL);
        let mut file = File::create(&partial)?;
        file.write_all(&content)?;
        file.sync_all()?;
        drop(file);
        fs::rename(partial, &self.path)?;
        Ok(content.len())
    }
}

#[derive(Serialize)]
struct Written<'a> {
    version: u32,
    visits: &'a [VisitEntry],
}

#[derive(Deserialize)]
struct Stored {
    version: u32,
    visits: Vec<VisitEntry>,
}

pub fn path(folder: &Path) -> PathBuf {
    folder.join(NAME)
}

pub fn read(path: &Path) -> Vec<VisitEntry> {
    let Ok(content) = fs::read_to_string(path) else {
        return Vec::new();
    };
    match serde_json::from_str::<Stored>(&content) {
        Ok(stored) if stored.version == VERSION => {
            let mut visits = stored.visits;
            visits.truncate(CAPACITY);
            log::info!("history read visits={}", visits.len());
            visits
        }
        _ => {
            log::warn!("history unreadable and ignored");
            Vec::new()
        }
    }
}
