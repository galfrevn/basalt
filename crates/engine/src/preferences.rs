use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use basalt_model::Preferences;

pub struct PreferencesFile {
    path: PathBuf,
    preferences: Preferences,
}

impl PreferencesFile {
    pub fn open(folder: PathBuf) -> Self {
        let path = folder.join("preferences.json");
        let preferences = read(&path).unwrap_or_default();
        Self { path, preferences }
    }

    pub fn current(&self) -> &Preferences {
        &self.preferences
    }

    pub fn set_theme(&mut self, theme: String) -> io::Result<()> {
        self.preferences.theme = theme;
        write(&self.path, &self.preferences)
    }
}

fn read(path: &Path) -> Option<Preferences> {
    let content = fs::read_to_string(path).ok()?;
    serde_json::from_str(&content).ok()
}

fn write(path: &Path, preferences: &Preferences) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let content = serde_json::to_string_pretty(preferences).map_err(io::Error::other)?;
    fs::write(path, content)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let folder = std::env::temp_dir().join(format!("basalt-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&folder);
        folder
    }

    #[test]
    fn a_missing_file_gives_the_defaults() {
        let file = PreferencesFile::open(folder("missing"));
        assert_eq!(file.current(), &Preferences::default());
    }

    #[test]
    fn a_saved_theme_survives_reopening() {
        let location = folder("saved");
        PreferencesFile::open(location.clone())
            .set_theme(String::from("light"))
            .expect("the theme is saved");
        assert_eq!(PreferencesFile::open(location).current().theme, "light");
    }
}
