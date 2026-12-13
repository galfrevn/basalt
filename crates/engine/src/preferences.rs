use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use basalt_model::{
    AssistantSettings, DigestRules, EntryIdentifier, FilterSettings, FontCatalog, HomeTab, Layout,
    MutedAccount, Position, Preferences, Reading,
};

use crate::columns;
use crate::font::is_offered;
use crate::storage::Storage;

pub const SHARED: &str = "preferences.json";
pub const PERSONAL: &str = "personal.json";

pub struct PreferencesFile {
    shared_path: PathBuf,
    personal_path: PathBuf,
    preferences: Preferences,
    persisted: Preferences,
}

impl PreferencesFile {
    pub fn open(storage: &Storage) -> Self {
        let shared_path = storage.shared.join(SHARED);
        let personal_path = storage.account.join(PERSONAL);
        let mut preferences = read(&shared_path).unwrap_or_default();
        if let Some(personal) = read_personal(&personal_path) {
            personal.apply(&mut preferences);
        }
        Self {
            shared_path,
            personal_path,
            persisted: preferences.clone(),
            preferences,
        }
    }

    pub fn current(&self) -> &Preferences {
        &self.preferences
    }

    pub fn set_theme(&mut self, theme: String) -> io::Result<()> {
        self.update(|preferences| preferences.theme = theme)
    }

    pub fn set_accent(&mut self, accent: String) -> io::Result<()> {
        self.update(|preferences| preferences.accent = accent)
    }

    pub fn set_font(&mut self, font: String) -> io::Result<()> {
        self.update(|preferences| preferences.font = font)
    }

    pub fn set_code_font(&mut self, code_font: String) -> io::Result<()> {
        self.update(|preferences| preferences.code_font = code_font)
    }

    pub fn keep_available_fonts(&mut self, catalog: &FontCatalog) -> io::Result<bool> {
        let is_font_offered = is_offered(&catalog.body, &self.preferences.font);
        let is_code_font_offered = is_offered(&catalog.code, &self.preferences.code_font);
        if is_font_offered && is_code_font_offered {
            return Ok(false);
        }
        let defaults = Preferences::default();
        self.update(|preferences| {
            if !is_font_offered {
                preferences.font = defaults.font;
            }
            if !is_code_font_offered {
                preferences.code_font = defaults.code_font;
            }
        })?;
        Ok(true)
    }

    pub fn set_text_size(&mut self, text_size: String) -> io::Result<()> {
        self.update(|preferences| preferences.text_size = text_size)
    }

    pub fn set_disabled_plugins(&mut self, disabled_plugins: Vec<String>) -> io::Result<()> {
        self.update(|preferences| preferences.disabled_plugins = disabled_plugins)
    }

    pub fn set_assistant(&mut self, settings: AssistantSettings) -> io::Result<()> {
        self.update(|preferences| preferences.assistant = settings)
    }

    pub fn consent_assistant(&mut self) -> io::Result<()> {
        self.update(|preferences| {
            preferences.assistant_consent = Some(preferences.assistant.remote_address.clone());
        })
    }

    pub fn set_layout(&mut self, mut layout: Layout) -> io::Result<()> {
        layout.columns = columns::choose(layout.columns);
        let is_remembered = layout.is_reading_position_remembered;
        self.update(|preferences| preferences.layout = layout)?;
        if !is_remembered {
            for tab in [HomeTab::ForYou, HomeTab::Following] {
                self.preferences.reading_mut(tab).positions =
                    self.persisted.reading(tab).positions.clone();
            }
        }
        Ok(())
    }

    pub fn remember_positions(&mut self, tab: HomeTab, positions: Vec<Position>) {
        self.preferences.reading_mut(tab).positions = positions;
    }

    pub fn save_positions(&mut self) -> io::Result<()> {
        self.save(&self.preferences.clone())?;
        self.persisted = self.preferences.clone();
        Ok(())
    }

    pub fn remember_seen(&mut self, tab: HomeTab, identifier: EntryIdentifier) {
        self.preferences.reading_mut(tab).seen = Some(identifier);
    }

    pub fn set_history_paused(&mut self, is_paused: bool) -> io::Result<()> {
        self.update(|preferences| preferences.is_history_paused = is_paused)
    }

    pub fn finish_onboarding(&mut self) -> io::Result<()> {
        self.update(|preferences| preferences.is_onboarded = true)
    }

    pub fn remember_caught_up(&mut self, created_at: &str) {
        let caught_up_at = &mut self.preferences.caught_up_at;
        if caught_up_at
            .as_deref()
            .is_none_or(|current| created_at > current)
        {
            *caught_up_at = Some(String::from(created_at));
        }
    }

    pub fn set_digest_rules(&mut self, rules: DigestRules) -> io::Result<()> {
        self.update(|preferences| preferences.digest = rules)
    }

    pub fn set_hidden(&mut self, identifier: String, is_hidden: bool) -> io::Result<()> {
        self.update(|preferences| change(&mut preferences.hidden_posts, identifier, is_hidden))
    }

    pub fn mute(&mut self, account: MutedAccount) -> io::Result<()> {
        self.update(|preferences| {
            preferences
                .muted
                .retain(|muted| muted.handle != account.handle);
            preferences.muted.push(account);
        })
    }

    pub fn unmute(&mut self, handle: &str) -> io::Result<()> {
        let handle = handle.to_lowercase();
        self.update(|preferences| preferences.muted.retain(|muted| muted.handle != handle))
    }

    pub fn set_filters(&mut self, filters: FilterSettings) -> io::Result<()> {
        self.update(|preferences| preferences.filters = filters)
    }

    fn update(&mut self, change: impl FnOnce(&mut Preferences)) -> io::Result<()> {
        let mut next = self.preferences.clone();
        change(&mut next);
        let mut persisted = next.clone();
        persisted.for_you_reading = self.persisted.for_you_reading.clone();
        persisted.following_reading = self.persisted.following_reading.clone();
        persisted.caught_up_at = self.persisted.caught_up_at.clone();
        self.save(&persisted)?;
        self.preferences = next;
        self.persisted = persisted;
        Ok(())
    }

    fn save(&self, preferences: &Preferences) -> io::Result<()> {
        write(&self.shared_path, &shared(preferences))?;
        write_personal(&self.personal_path, &Personal::of(preferences))
    }
}

#[derive(Default, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase", default)]
struct Personal {
    hidden_posts: Vec<String>,
    muted: Vec<MutedAccount>,
    filters: FilterSettings,
    is_history_paused: bool,
    for_you_reading: Reading,
    following_reading: Reading,
    digest: DigestRules,
    caught_up_at: Option<String>,
}

impl Personal {
    fn of(preferences: &Preferences) -> Self {
        Self {
            hidden_posts: preferences.hidden_posts.clone(),
            muted: preferences.muted.clone(),
            filters: preferences.filters.clone(),
            is_history_paused: preferences.is_history_paused,
            for_you_reading: preferences.for_you_reading.clone(),
            following_reading: preferences.following_reading.clone(),
            digest: preferences.digest.clone(),
            caught_up_at: preferences.caught_up_at.clone(),
        }
    }

    fn apply(self, preferences: &mut Preferences) {
        preferences.hidden_posts = self.hidden_posts;
        preferences.muted = self.muted;
        preferences.filters = self.filters;
        preferences.is_history_paused = self.is_history_paused;
        preferences.for_you_reading = self.for_you_reading;
        preferences.following_reading = self.following_reading;
        preferences.digest = self.digest;
        preferences.caught_up_at = self.caught_up_at;
    }
}

fn shared(preferences: &Preferences) -> Preferences {
    let mut shared = preferences.clone();
    Personal::default().apply(&mut shared);
    shared
}

pub fn carve(root: &Path, account: &Path) -> io::Result<()> {
    let path = root.join(SHARED);
    let Some(preferences) = read(&path) else {
        return Ok(());
    };
    write_personal(&account.join(PERSONAL), &Personal::of(&preferences))?;
    write(&path, &shared(&preferences))
}

fn read_personal(path: &Path) -> Option<Personal> {
    serde_json::from_str(&fs::read_to_string(path).ok()?).ok()
}

fn write_personal(path: &Path, personal: &Personal) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let content = serde_json::to_string_pretty(personal).map_err(io::Error::other)?;
    fs::write(path, content)
}

fn change(items: &mut Vec<String>, value: String, is_present: bool) {
    items.retain(|item| item != &value);
    if is_present {
        items.push(value);
    }
}

fn read(path: &Path) -> Option<Preferences> {
    let content = fs::read_to_string(path).ok()?;
    let stored: StoredPreferences = serde_json::from_str(&content).ok()?;
    let mut preferences = stored.preferences;
    preferences.layout.columns = columns::choose(preferences.layout.columns);
    if preferences.muted.is_empty()
        && let Some(handles) = stored.muted_handles
    {
        preferences.muted = handles
            .into_iter()
            .map(|handle| MutedAccount::new(handle, None))
            .collect();
    }
    if stored.bridge_plugin_version.is_none() {
        preferences
            .disabled_plugins
            .retain(|identifier| identifier != "bridge");
        if !stored.is_bridge_enabled.unwrap_or(false) {
            preferences.disabled_plugins.push(String::from("bridge"));
        }
    }
    if stored.inspector_plugin_version.is_none()
        && !preferences
            .disabled_plugins
            .iter()
            .any(|identifier| identifier == "inspector")
    {
        preferences.disabled_plugins.push(String::from("inspector"));
    }
    if stored.assistant_plugin_version.is_none()
        && !preferences
            .disabled_plugins
            .iter()
            .any(|identifier| identifier == "assistant")
    {
        preferences.disabled_plugins.push(String::from("assistant"));
    }
    Some(preferences)
}

#[derive(serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct StoredPreferences {
    #[serde(flatten)]
    preferences: Preferences,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    is_bridge_enabled: Option<bool>,
    #[serde(default)]
    bridge_plugin_version: Option<u8>,
    #[serde(default)]
    inspector_plugin_version: Option<u8>,
    #[serde(default)]
    assistant_plugin_version: Option<u8>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    muted_handles: Option<Vec<String>>,
}

fn write(path: &Path, preferences: &Preferences) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let content = serde_json::to_string_pretty(&StoredPreferences {
        preferences: preferences.clone(),
        is_bridge_enabled: None,
        muted_handles: None,
        bridge_plugin_version: Some(1),
        inspector_plugin_version: Some(1),
        assistant_plugin_version: Some(1),
    })
    .map_err(io::Error::other)?;
    fs::write(path, content)
}

#[cfg(test)]
mod tests {
    use basalt_model::{Arrangement, Density, SearchTab, Surface, Width};

    use super::*;

    #[test]
    fn the_inspector_is_disabled_for_existing_preferences_until_enabled() {
        let folder = tempfile::tempdir().unwrap();
        fs::write(
            folder.path().join("preferences.json"),
            r#"{"theme":"dark","disabledPlugins":[],"bridgePluginVersion":1}"#,
        )
        .unwrap();
        let mut file = PreferencesFile::open(&Storage::single(folder.path().to_path_buf()));
        assert!(
            file.current()
                .disabled_plugins
                .contains(&"inspector".into())
        );
        file.set_disabled_plugins(vec![]).unwrap();
        assert!(
            !PreferencesFile::open(&Storage::single(folder.path().to_path_buf()))
                .current()
                .disabled_plugins
                .contains(&"inspector".into())
        );
    }

    fn folder(name: &str) -> PathBuf {
        let folder = std::env::temp_dir().join(format!("basalt-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&folder);
        folder
    }

    #[test]
    fn failed_writes_leave_every_preference_unchanged() {
        let location = folder("failed-write");
        fs::create_dir_all(location.join("preferences.json"))
            .expect("the failing store is created");
        let mut file = PreferencesFile::open(&Storage::single(location));
        let original = file.current().clone();
        assert!(file.set_theme("light".into()).is_err());
        assert_eq!(file.current(), &original);
        assert!(file.set_accent("violet".into()).is_err());
        assert_eq!(file.current(), &original);
        assert!(file.set_font("serif".into()).is_err());
        assert_eq!(file.current(), &original);
        assert!(file.set_text_size("large".into()).is_err());
        assert_eq!(file.current(), &original);
        assert!(file.set_disabled_plugins(vec!["example".into()]).is_err());
        assert_eq!(file.current(), &original);
        assert!(
            file.set_layout(Layout {
                width: Width::Wide,
                ..Layout::default()
            })
            .is_err()
        );
        assert_eq!(file.current(), &original);
    }

    #[test]
    fn the_assistant_is_disabled_for_existing_preferences_until_enabled() {
        let folder = tempfile::tempdir().unwrap();
        fs::write(
            folder.path().join("preferences.json"),
            r#"{"theme":"dark","disabledPlugins":[],"bridgePluginVersion":1,"inspectorPluginVersion":1}"#,
        )
        .unwrap();
        let mut file = PreferencesFile::open(&Storage::single(folder.path().to_path_buf()));
        assert_eq!(file.current().disabled_plugins, ["assistant"]);
        file.set_disabled_plugins(vec![]).unwrap();
        assert!(
            PreferencesFile::open(&Storage::single(folder.path().to_path_buf()))
                .current()
                .disabled_plugins
                .is_empty()
        );
    }

    #[test]
    fn consent_covers_only_the_remote_address_chosen_when_it_was_given() {
        let folder = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(folder.path().to_path_buf()));
        let first = AssistantSettings {
            remote_address: String::from("https://first.example.com/v1"),
            ..AssistantSettings::default()
        };
        file.set_assistant(first).unwrap();
        file.consent_assistant().unwrap();
        file.set_assistant(AssistantSettings {
            remote_address: String::from("https://second.example.com/v1"),
            ..AssistantSettings::default()
        })
        .unwrap();
        let reopened = PreferencesFile::open(&Storage::single(folder.path().to_path_buf()));
        assert_eq!(
            reopened.current().assistant_consent.as_deref(),
            Some("https://first.example.com/v1")
        );
        assert_eq!(
            reopened.current().assistant.remote_address,
            "https://second.example.com/v1"
        );
    }

    #[test]
    fn a_missing_file_gives_the_defaults() {
        let file = PreferencesFile::open(&Storage::single(folder("missing")));
        assert_eq!(file.current(), &Preferences::default());
    }

    #[test]
    fn a_fresh_install_is_shown_the_first_run_flow_until_it_is_finished() {
        let location = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert!(!file.current().is_onboarded);
        file.finish_onboarding().unwrap();
        let reopened = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert!(reopened.current().is_onboarded);
    }

    #[test]
    fn a_file_written_before_the_first_run_flow_existed_is_already_onboarded() {
        let location = tempfile::tempdir().unwrap();
        fs::write(
            location.path().join("preferences.json"),
            r#"{"theme":"dark"}"#,
        )
        .unwrap();
        let file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert!(file.current().is_onboarded);
    }

    fn position(identifier: &str, offset: i32) -> basalt_model::Position {
        basalt_model::Position {
            identifier: basalt_model::EntryIdentifier(identifier.into()),
            offset,
        }
    }

    #[test]
    fn an_older_layout_enables_remembering_the_reading_position() {
        let location = tempfile::tempdir().unwrap();
        fs::write(
            location.path().join("preferences.json"),
            r#"{"theme":"light","layout":{}}"#,
        )
        .unwrap();
        let file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert!(file.current().layout.is_reading_position_remembered);
        assert!(file.current().for_you_reading.positions.is_empty());
        assert!(file.current().following_reading.positions.is_empty());
    }

    #[test]
    fn reading_positions_for_home_tabs_survive_reopening() {
        use basalt_model::HomeTab;

        let location = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.remember_positions(
            HomeTab::ForYou,
            vec![position("first", 31), position("next", -90)],
        );
        file.remember_positions(HomeTab::Following, vec![position("second", 7)]);
        file.save_positions().unwrap();
        let reopened = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert_eq!(
            reopened.current().for_you_reading.positions,
            [position("first", 31), position("next", -90)]
        );
        assert_eq!(
            reopened.current().following_reading.positions,
            [position("second", 7)]
        );
    }

    #[test]
    fn pending_positions_are_saved_together_without_early_writes() {
        use basalt_model::HomeTab;

        let location = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.remember_positions(HomeTab::ForYou, vec![position("first", 12)]);
        assert!(!location.path().join("preferences.json").exists());
        file.save_positions().unwrap();
        assert_eq!(
            PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
                .current()
                .for_you_reading
                .positions,
            [position("first", 12)]
        );
    }

    #[test]
    fn another_preference_does_not_flush_a_pending_reading_position() {
        use basalt_model::HomeTab;

        let location = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.remember_positions(HomeTab::ForYou, vec![position("first", 12)]);
        file.set_theme("light".into()).unwrap();
        let reopened = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert_eq!(reopened.current().theme, "light");
        assert!(reopened.current().for_you_reading.positions.is_empty());
        file.save_positions().unwrap();
        assert_eq!(
            PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
                .current()
                .for_you_reading
                .positions,
            [position("first", 12)]
        );
    }

    #[test]
    fn disabling_the_setting_discards_a_pending_reading_position() {
        use basalt_model::HomeTab;

        let location = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.remember_positions(HomeTab::ForYou, vec![position("first", 12)]);
        file.set_layout(Layout {
            is_reading_position_remembered: false,
            ..Layout::default()
        })
        .unwrap();
        file.save_positions().unwrap();
        assert!(
            PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
                .current()
                .for_you_reading
                .positions
                .is_empty()
        );
    }

    #[test]
    fn focus_mode_is_saved_and_restored_in_layout_preferences() {
        let location = folder("focus");
        let layout: Layout =
            serde_json::from_str(r#"{"isFocusMode":true}"#).expect("the layout is readable");
        PreferencesFile::open(&Storage::single(location.clone()))
            .set_layout(layout)
            .expect("the layout is saved");
        let saved = serde_json::to_value(
            &PreferencesFile::open(&Storage::single(location))
                .current()
                .layout,
        )
        .expect("the layout is serializable");
        assert_eq!(saved["isFocusMode"], true);
    }

    #[test]
    fn an_older_layout_defaults_to_focus_mode_off() {
        let layout: Layout = serde_json::from_str(r#"{"isContextOpen":true}"#)
            .expect("the older layout is readable");
        assert!(!layout.is_focus_mode);
        assert!(layout.is_reading_position_remembered);
        assert!(layout.is_context_open);
    }

    #[test]
    fn an_accent_is_saved_and_restored() {
        let location = folder("accent");
        PreferencesFile::open(&Storage::single(location.clone()))
            .set_accent(String::from("violet"))
            .expect("the accent is saved");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .accent,
            "violet"
        );
    }

    #[test]
    fn an_older_file_gets_the_default_accent() {
        let location = folder("older-accent");
        fs::create_dir_all(&location).expect("the folder is created");
        fs::write(location.join("preferences.json"), r#"{ "theme": "light" }"#)
            .expect("the file is written");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .accent,
            "blue"
        );
    }

    #[test]
    fn a_font_is_saved_and_restored() {
        let location = folder("font");
        PreferencesFile::open(&Storage::single(location.clone()))
            .set_font(String::from("serif"))
            .expect("the font is saved");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .font,
            "serif"
        );
    }

    #[test]
    fn an_older_file_gets_the_default_font() {
        let location = folder("older-font");
        fs::create_dir_all(&location).expect("the folder is created");
        fs::write(location.join("preferences.json"), r#"{ "theme": "light" }"#)
            .expect("the file is written");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .font,
            "jakarta"
        );
    }

    #[test]
    fn a_code_font_is_saved_and_restored() {
        let location = tempfile::tempdir().expect("the folder is created");
        PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
            .set_code_font(String::from("Menlo"))
            .expect("the code font is saved");
        let reopened = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert_eq!(reopened.current().code_font, "Menlo");
    }

    #[test]
    fn an_older_file_gets_the_default_code_font() {
        let location = tempfile::tempdir().expect("the folder is created");
        fs::write(
            location.path().join("preferences.json"),
            r#"{ "theme": "light", "font": "serif" }"#,
        )
        .expect("the file is written");
        let file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert_eq!(file.current().font, "serif");
        assert_eq!(file.current().code_font, "jetbrains");
    }

    fn catalog(body: &[&str], code: &[&str]) -> FontCatalog {
        let group = |installed: &[&str]| basalt_model::FontGroup {
            curated: vec![
                basalt_model::FontChoice {
                    identifier: String::from("jakarta"),
                    title: String::from("Plus Jakarta Sans"),
                },
                basalt_model::FontChoice {
                    identifier: String::from("jetbrains"),
                    title: String::from("JetBrains Mono"),
                },
            ],
            installed: installed.iter().copied().map(String::from).collect(),
        };
        FontCatalog {
            body: group(body),
            code: group(code),
        }
    }

    #[test]
    fn fonts_that_are_no_longer_installed_fall_back_to_the_system_fonts() {
        let location = tempfile::tempdir().expect("the folder is created");
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.set_font(String::from("Fira Sans"))
            .expect("the font is saved");
        file.set_code_font(String::from("Victor Mono"))
            .expect("the code font is saved");
        let is_changed = file
            .keep_available_fonts(&catalog(&["Georgia"], &["Menlo"]))
            .expect("the fallback is saved");
        assert!(is_changed);
        let reopened = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert_eq!(reopened.current().font, "jakarta");
        assert_eq!(reopened.current().code_font, "jetbrains");
    }

    #[test]
    fn installed_and_suggested_fonts_are_kept() {
        let location = tempfile::tempdir().expect("the folder is created");
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.set_font(String::from("Fira Sans"))
            .expect("the font is saved");
        let is_changed = file
            .keep_available_fonts(&catalog(&["Fira Sans"], &[]))
            .expect("nothing needs saving");
        assert!(!is_changed);
        assert_eq!(file.current().font, "Fira Sans");
        assert_eq!(file.current().code_font, "jetbrains");
    }

    #[test]
    fn a_text_size_is_saved_and_restored() {
        let location = folder("text-size");
        PreferencesFile::open(&Storage::single(location.clone()))
            .set_text_size(String::from("large"))
            .expect("the text size is saved");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .text_size,
            "large"
        );
    }

    #[test]
    fn an_older_file_gets_the_default_text_size() {
        let location = folder("older-text-size");
        fs::create_dir_all(&location).expect("the folder is created");
        fs::write(location.join("preferences.json"), r#"{ "theme": "light" }"#)
            .expect("the file is written");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .text_size,
            "medium"
        );
    }

    #[test]
    fn disabled_plugins_are_saved_and_restored() {
        let location = folder("plugins");
        PreferencesFile::open(&Storage::single(location.clone()))
            .set_disabled_plugins(vec![String::from("example")])
            .expect("the plugins are saved");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .disabled_plugins,
            vec!["example"]
        );
    }

    #[test]
    fn an_older_file_disables_the_bridge_inspector_and_assistant_plugins() {
        let location = folder("older-plugins");
        fs::create_dir_all(&location).expect("the folder is created");
        fs::write(location.join("preferences.json"), r#"{ "theme": "light" }"#)
            .expect("the file is written");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .disabled_plugins,
            ["inspector", "assistant", "bridge"]
        );
    }

    #[test]
    fn the_bridge_is_off_for_older_files_and_its_choice_survives_reopening() {
        let location = folder("bridge");
        fs::create_dir_all(&location).unwrap();
        fs::write(location.join("preferences.json"), r#"{"theme":"light"}"#).unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.clone()));
        assert_eq!(
            file.current().disabled_plugins,
            ["inspector", "assistant", "bridge"]
        );
        file.set_disabled_plugins(vec![]).unwrap();
        assert!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .disabled_plugins
                .is_empty()
        );
    }

    #[test]
    fn legacy_bridge_enablement_becomes_the_plugin_preference() {
        let folder = tempfile::tempdir().unwrap();
        fs::write(
            folder.path().join("preferences.json"),
            r#"{"theme":"dark","disabledPlugins":[],"isBridgeEnabled":false}"#,
        )
        .unwrap();
        assert!(
            PreferencesFile::open(&Storage::single(folder.path().to_path_buf()))
                .current()
                .disabled_plugins
                .contains(&"bridge".into())
        );
        fs::write(
            folder.path().join("preferences.json"),
            r#"{"theme":"dark","disabledPlugins":[],"isBridgeEnabled":true}"#,
        )
        .unwrap();
        let mut file = PreferencesFile::open(&Storage::single(folder.path().to_path_buf()));
        assert!(!file.current().disabled_plugins.contains(&"bridge".into()));
        file.set_disabled_plugins(vec!["bridge".into()]).unwrap();
        assert!(
            PreferencesFile::open(&Storage::single(folder.path().to_path_buf()))
                .current()
                .disabled_plugins
                .contains(&"bridge".into())
        );
    }

    #[test]
    fn quiet_preferences_survive_reopening_and_can_be_undone() {
        let location = folder("quiet");
        let mut file = PreferencesFile::open(&Storage::single(location.clone()));
        file.set_hidden("post".into(), true).expect("hidden");
        file.mute(MutedAccount::new(
            String::from("Reader"),
            Some(String::from("2026-01-01T00:00:00Z")),
        ))
        .expect("muted");
        let mut reopened = PreferencesFile::open(&Storage::single(location.clone()));
        assert_eq!(reopened.current().hidden_posts, vec!["post"]);
        assert_eq!(reopened.current().muted[0].handle, "reader");
        assert_eq!(
            reopened.current().muted[0].muted_at.as_deref(),
            Some("2026-01-01T00:00:00Z")
        );
        reopened.set_hidden("post".into(), false).expect("restored");
        reopened.unmute("READER").expect("unmuted");
        let reopened = PreferencesFile::open(&Storage::single(location));
        assert!(reopened.current().hidden_posts.is_empty());
        assert!(reopened.current().muted.is_empty());
    }

    #[test]
    fn muted_handles_from_an_older_file_become_accounts_without_a_date() {
        let location = tempfile::tempdir().unwrap();
        fs::write(
            location.path().join("preferences.json"),
            r#"{"theme":"dark","mutedHandles":["growthhacks","dailyalpha"]}"#,
        )
        .expect("the file is written");
        let file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        let muted = &file.current().muted;
        assert_eq!(muted.len(), 2);
        assert_eq!(muted[0].handle, "growthhacks");
        assert_eq!(muted[0].muted_at, None);
    }

    #[test]
    fn older_preferences_have_no_hidden_posts_or_muted_accounts() {
        let location = folder("older-quiet");
        fs::create_dir_all(&location).expect("the folder is created");
        fs::write(location.join("preferences.json"), r#"{ "theme": "light" }"#)
            .expect("the file is written");
        let file = PreferencesFile::open(&Storage::single(location));
        assert_eq!(file.current().theme, "light");
        assert!(file.current().hidden_posts.is_empty());
        assert!(file.current().muted.is_empty());
    }

    #[test]
    fn an_older_file_gets_the_default_digest_rules_and_no_caught_up_time() {
        let location = tempfile::tempdir().unwrap();
        fs::write(
            location.path().join("preferences.json"),
            r#"{"theme":"light","digest":{"accounts":["ada"]}}"#,
        )
        .unwrap();
        let file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        let rules = &file.current().digest;
        assert_eq!(rules.accounts, ["ada"]);
        assert!(rules.keywords.is_empty());
        assert!(rules.is_engagement_weighted);
        assert!(!rules.are_reposts_demoted);
        assert!(!rules.are_replies_demoted);
        assert_eq!(rules.author_limit, 3);
        assert_eq!(file.current().caught_up_at, None);
        assert_eq!(Preferences::default().digest, DigestRules::default());
    }

    #[test]
    fn digest_rules_survive_reopening() {
        let location = tempfile::tempdir().unwrap();
        let rules = DigestRules {
            accounts: vec![String::from("ada")],
            keywords: vec![String::from("rust")],
            is_engagement_weighted: false,
            are_reposts_demoted: true,
            are_replies_demoted: true,
            author_limit: 5,
        };
        PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
            .set_digest_rules(rules.clone())
            .unwrap();
        assert_eq!(
            PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
                .current()
                .digest,
            rules
        );
    }

    #[test]
    fn the_caught_up_time_only_moves_forward_and_is_saved_with_positions() {
        let location = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.remember_caught_up("2026-03-01T10:00:00Z");
        file.remember_caught_up("2026-03-01T09:00:00Z");
        file.set_theme(String::from("light")).unwrap();
        assert_eq!(
            PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
                .current()
                .caught_up_at,
            None
        );
        file.save_positions().unwrap();
        assert_eq!(
            PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
                .current()
                .caught_up_at
                .as_deref(),
            Some("2026-03-01T10:00:00Z")
        );
    }

    #[test]
    fn a_saved_theme_survives_reopening() {
        let location = folder("saved");
        PreferencesFile::open(&Storage::single(location.clone()))
            .set_theme(String::from("light"))
            .expect("the theme is saved");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .theme,
            "light"
        );
    }

    #[test]
    fn a_saved_layout_survives_reopening() {
        let location = folder("layout");
        let layout = Layout {
            is_sidebar_collapsed: true,
            width: Width::Wide,
            density: Density::Compact,
            is_context_open: true,
            is_focus_mode: true,
            is_reading_position_remembered: false,
            arrangement: Arrangement::Columns,
            columns: vec![
                Surface::Bookmarks,
                Surface::List {
                    identifier: String::from("42"),
                },
                Surface::Search {
                    query: String::from("rust"),
                    tab: SearchTab::Latest,
                },
            ],
        };
        PreferencesFile::open(&Storage::single(location.clone()))
            .set_layout(layout.clone())
            .expect("the layout is saved");
        assert_eq!(
            PreferencesFile::open(&Storage::single(location))
                .current()
                .layout,
            layout
        );
    }

    #[test]
    fn a_file_saved_before_layouts_keeps_its_theme_and_gets_the_default_layout() {
        let location = folder("older");
        fs::create_dir_all(&location).expect("the folder is created");
        fs::write(location.join("preferences.json"), r#"{ "theme": "light" }"#)
            .expect("the file is written");
        let file = PreferencesFile::open(&Storage::single(location));
        assert_eq!(file.current().theme, "light");
        assert_eq!(file.current().layout, Layout::default());
    }

    #[test]
    fn an_older_file_keeps_its_layout_and_gets_new_defaults() {
        let location = folder("older-appearance");
        fs::create_dir_all(&location).expect("the folder is created");
        fs::write(
            location.join("preferences.json"),
            r#"{"theme":"light","layout":{"isSidebarCollapsed":true,"width":"wide","density":"compact","isContextOpen":true}}"#,
        )
        .expect("the file is written");
        let file = PreferencesFile::open(&Storage::single(location));
        assert_eq!(file.current().theme, "light");
        assert_eq!(file.current().layout.width, Width::Wide);
        assert!(file.current().layout.is_sidebar_collapsed);
        assert_eq!(file.current().layout.density, Density::Compact);
        assert!(file.current().layout.is_context_open);
        assert_eq!(file.current().accent, "blue");
        assert_eq!(file.current().font, "jakarta");
        assert_eq!(file.current().text_size, "medium");
        assert_eq!(
            file.current().disabled_plugins,
            ["inspector", "assistant", "bridge"]
        );
        assert_eq!(file.current().layout.arrangement, Arrangement::Single);
        assert_eq!(file.current().layout.columns, Layout::default().columns);
    }

    #[test]
    fn a_saved_column_set_is_cleaned_before_it_is_kept() {
        let location = tempfile::tempdir().unwrap();
        let mut file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        file.set_layout(Layout {
            arrangement: Arrangement::Columns,
            columns: vec![Surface::Lists, Surface::Bookmarks, Surface::Bookmarks],
            ..Layout::default()
        })
        .unwrap();
        let expected = vec![Surface::Bookmarks, Layout::default().columns[0].clone()];
        assert_eq!(file.current().layout.columns, expected);
        assert_eq!(
            PreferencesFile::open(&Storage::single(location.path().to_path_buf()))
                .current()
                .layout
                .columns,
            expected
        );
    }

    #[test]
    fn a_hand_edited_file_with_one_column_opens_with_two() {
        let location = tempfile::tempdir().unwrap();
        fs::write(
            location.path().join("preferences.json"),
            r#"{"theme":"dark","layout":{"arrangement":"columns","columns":[{"kind":"bookmarks"}]}}"#,
        )
        .unwrap();
        let file = PreferencesFile::open(&Storage::single(location.path().to_path_buf()));
        assert_eq!(file.current().layout.arrangement, Arrangement::Columns);
        assert_eq!(file.current().layout.columns.len(), 2);
        assert_eq!(file.current().layout.columns[0], Surface::Bookmarks);
    }
}
