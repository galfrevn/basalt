use basalt_article::Articles;
use basalt_assistant::{Abort, Keychain, Request, Secret, SystemKeychain, Target};
use basalt_engine::{ExportFormat, ImageRequest, InstalledFonts, font_catalog};
use basalt_model::{
    Action, Article, AssistantEvent, AssistantFailure, AssistantSettings, AssistantTask,
    DigestRules, FilterPreview, FilterSettings, FontCatalog, Found, Landing, Layout, Person,
    Portrait, Position, PostIdentifier, Published, Surface,
};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Instant;
use tauri::ipc::Channel;
use tauri::{AppHandle, State, Webview};
use tauri_plugin_opener::OpenerExt;

use crate::accounts::Accounts;
use crate::bridge::{Bridge, BridgeStatus};
use crate::cache::Cached;
use crate::startup::Startup;
use crate::{Helper, Images};

type Outcome = Result<(), String>;

fn describe(error: impl ToString) -> String {
    error.to_string()
}

#[tauri::command]
pub fn snapshot(accounts: State<'_, Arc<Accounts>>) -> Published {
    let engine = accounts.active();
    engine.snapshot()
}

#[tauri::command]
pub fn sign_in(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.sign_in().map_err(describe)
}

#[tauri::command]
pub fn cancel_sign_in(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.cancel_sign_in().map_err(describe)
}

#[tauri::command]
pub fn retry_connection(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.retry_connection().map_err(describe)
}

#[tauri::command]
pub fn load_more(accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.load_more();
}

#[tauri::command]
pub fn prefetch_images(sources: Vec<String>, images: State<'_, Arc<Images>>) {
    let images = Arc::clone(&images);
    tauri::async_runtime::spawn_blocking(move || {
        let requests: Vec<ImageRequest> = sources
            .iter()
            .filter_map(|source| ImageRequest::parse(source).ok())
            .collect();
        images.prefetch(&requests);
    });
}

#[tauri::command]
pub fn open(surface: Surface, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.open(surface).map_err(describe)
}

#[tauri::command]
pub fn keep(surfaces: Vec<Surface>, accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.keep(surfaces);
}

#[tauri::command]
pub fn act(action: Action, accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.act(action);
}

#[tauri::command]
pub fn browse(
    post: PostIdentifier,
    accounts: State<'_, Arc<Accounts>>,
    handle: AppHandle,
) -> Outcome {
    let engine = accounts.active();
    let permalink = engine
        .permalink(&post)
        .ok_or_else(|| String::from("the post is no longer in a feed"))?;
    handle
        .opener()
        .open_url(permalink, None::<&str>)
        .map_err(describe)
}

#[tauri::command]
pub fn portrait(handle: String, accounts: State<'_, Arc<Accounts>>) -> Option<Portrait> {
    let engine = accounts.active();
    engine.portrait(&handle)
}

#[tauri::command]
pub fn find(query: String, accounts: State<'_, Arc<Accounts>>) -> Found {
    accounts.active().find(&query)
}

#[tauri::command]
pub fn people(prefix: String, limit: usize, accounts: State<'_, Arc<Accounts>>) -> Vec<Person> {
    accounts.active().people(&prefix, limit)
}

#[tauri::command]
pub fn export(
    identifiers: Vec<PostIdentifier>,
    format: ExportFormat,
    accounts: State<'_, Arc<Accounts>>,
) -> Result<String, String> {
    let engine = accounts.active();
    engine.export(&identifiers, format).map_err(describe)
}

#[tauri::command]
pub fn export_thread(accounts: State<'_, Arc<Accounts>>) -> Result<String, String> {
    let engine = accounts.active();
    engine.export_thread().map_err(describe)
}

#[tauri::command]
pub async fn read_article(
    address: String,
    articles: State<'_, Arc<Articles>>,
) -> Result<Article, String> {
    let articles = Arc::clone(&articles);
    let started = Instant::now();
    let outcome = tauri::async_runtime::spawn_blocking(move || articles.read(&address))
        .await
        .map_err(describe)?;
    match outcome {
        Ok(article) => {
            log::info!(
                "article read in {} ms with {} blocks",
                started.elapsed().as_millis(),
                article.blocks.len()
            );
            Ok(Article::clone(&article))
        }
        Err(failure) => {
            log::warn!("article not read: {failure}");
            Err(describe(failure))
        }
    }
}

#[tauri::command]
pub async fn export_article(
    address: String,
    articles: State<'_, Arc<Articles>>,
) -> Result<String, String> {
    let articles = Arc::clone(&articles);
    tauri::async_runtime::spawn_blocking(move || articles.markdown(&address))
        .await
        .map_err(describe)?
        .map_err(describe)
}

#[tauri::command]
pub fn set_theme(theme: String, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_theme(theme).map_err(describe)
}

#[tauri::command]
pub fn set_accent(accent: String, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_accent(accent).map_err(describe)
}

#[tauri::command]
pub fn set_font(font: String, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_font(font).map_err(describe)
}

#[tauri::command]
pub fn set_code_font(code_font: String, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_code_font(code_font).map_err(describe)
}

#[tauri::command(async)]
pub fn fonts() -> FontCatalog {
    font_catalog(&InstalledFonts)
}

#[tauri::command]
pub fn set_text_size(text_size: String, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_text_size(text_size).map_err(describe)
}

#[tauri::command]
pub fn set_disabled_plugins(
    disabled_plugins: Vec<String>,
    accounts: State<'_, Arc<Accounts>>,
) -> Outcome {
    let engine = accounts.active();
    engine
        .set_disabled_plugins(disabled_plugins)
        .map_err(describe)
}

#[tauri::command]
pub fn bridge_status(bridge: State<'_, Mutex<Bridge>>) -> Option<BridgeStatus> {
    bridge
        .lock()
        .unwrap_or_else(|failure| failure.into_inner())
        .status()
}

#[tauri::command(async)]
pub fn set_bridge_enabled(is_enabled: bool, bridge: State<'_, Mutex<Bridge>>) -> Outcome {
    let mut bridge = bridge.lock().unwrap_or_else(|failure| failure.into_inner());
    if is_enabled {
        bridge.start().map_err(describe)?;
    } else {
        bridge.stop();
    }
    Ok(())
}

#[tauri::command(async)]
pub fn regenerate_bridge_token(bridge: State<'_, Mutex<Bridge>>) -> Outcome {
    bridge
        .lock()
        .unwrap_or_else(|failure| failure.into_inner())
        .regenerate()
        .map_err(describe)
}

#[tauri::command]
pub fn set_layout(layout: Layout, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_layout(layout).map_err(describe)
}

#[tauri::command]
pub fn remember_position(
    surface: Surface,
    positions: Vec<Position>,
    accounts: State<'_, Arc<Accounts>>,
) {
    let engine = accounts.active();
    engine.remember_position(surface, positions);
}

#[tauri::command]
pub fn acknowledge_restore(surface: Surface, accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.acknowledge_restore(surface);
}

#[tauri::command]
pub fn open_digest(accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.open_digest();
}

#[tauri::command]
pub fn close_digest(accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.close_digest();
}

#[tauri::command]
pub fn set_digest_rules(rules: DigestRules, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_digest_rules(rules).map_err(describe)
}

#[tauri::command]
pub fn mark_digest_seen(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.mark_digest_seen().map_err(describe)
}

#[tauri::command]
pub fn set_filters(filters: FilterSettings, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_filters(filters).map_err(describe)
}

#[tauri::command]
pub fn filter_preview(accounts: State<'_, Arc<Accounts>>) -> FilterPreview {
    let engine = accounts.active();
    engine.filter_preview()
}

#[tauri::command]
pub fn set_words(source: String, words: Vec<String>, accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.set_words(source, words);
}

#[tauri::command]
pub fn set_hidden(
    identifier: String,
    is_hidden: bool,
    accounts: State<'_, Arc<Accounts>>,
) -> Outcome {
    let engine = accounts.active();
    engine.set_hidden(identifier, is_hidden).map_err(describe)
}

#[tauri::command]
pub fn set_collapsed(post: PostIdentifier, is_collapsed: bool, accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.set_collapsed(post, is_collapsed);
}

#[tauri::command]
pub fn set_muted(handle: String, is_muted: bool, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_muted(handle, is_muted).map_err(describe)
}

#[tauri::command]
pub fn record_article(accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.record_article();
}

#[tauri::command]
pub fn filter_history(query: String, accounts: State<'_, Arc<Accounts>>) {
    let engine = accounts.active();
    engine.filter_history(query);
}

#[tauri::command(async)]
pub fn clear_history(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.clear_history().map_err(describe)
}

#[tauri::command]
pub fn set_history_paused(is_paused: bool, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_history_paused(is_paused).map_err(describe)
}

#[tauri::command]
pub fn finish_onboarding(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.finish_onboarding().map_err(describe)
}

#[tauri::command]
pub fn set_assistant(settings: AssistantSettings, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.set_assistant(settings).map_err(describe)
}

#[tauri::command]
pub fn consent_assistant(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    let engine = accounts.active();
    engine.consent_assistant().map_err(describe)
}

#[tauri::command(async)]
pub fn assistant_key() -> Result<bool, AssistantFailure> {
    Ok(SystemKeychain.contains()?)
}

#[tauri::command(async)]
pub fn save_assistant_key(key: String) -> Result<(), AssistantFailure> {
    Ok(SystemKeychain.save(&Secret::new(&key)?)?)
}

#[tauri::command(async)]
pub fn delete_assistant_key() -> Result<(), AssistantFailure> {
    Ok(SystemKeychain.delete()?)
}

#[tauri::command(async)]
pub fn run_assistant(
    task: AssistantTask,
    events: Channel<AssistantEvent>,
    accounts: State<'_, Arc<Accounts>>,
    assistant: State<'_, Arc<Helper>>,
) -> Result<(), AssistantFailure> {
    let engine = accounts.active();
    let preferences = engine.preferences();
    let target = Target::choose(
        &preferences.assistant,
        preferences.assistant_consent.as_deref(),
        &SystemKeychain,
    )?;
    let request = Request::resolve(&task, &Cached(Arc::clone(&accounts)))?;
    let abort = assistant.begin();
    let assistant = Arc::clone(&assistant);
    let language = preferences.assistant.language;
    thread::spawn(move || {
        assistant.run(&target, &request, &language, &abort, &mut |event| {
            if events.send(event).is_err() {
                log::warn!("assistant event not delivered");
            }
        });
    });
    Ok(())
}

#[tauri::command(async)]
pub fn translate_post(
    post: PostIdentifier,
    accounts: State<'_, Arc<Accounts>>,
    assistant: State<'_, Arc<Helper>>,
) -> Result<(), AssistantFailure> {
    let engine = accounts.active();
    if !engine.translate(post.clone()) {
        return Ok(());
    }
    let preferences = engine.preferences();
    let started = (|| {
        let target = Target::choose(
            &preferences.assistant,
            preferences.assistant_consent.as_deref(),
            &SystemKeychain,
        )?;
        let request = Request::resolve(
            &AssistantTask::Translate { post: post.clone() },
            &Cached(Arc::clone(&accounts)),
        )?;
        Ok::<_, AssistantFailure>((target, request))
    })();
    let (target, request) = match started {
        Ok(started) => started,
        Err(failure) => {
            engine.fail_translation(&post);
            return Err(failure);
        }
    };
    let assistant = Arc::clone(&assistant);
    let engine = Arc::clone(&engine);
    let language = preferences.assistant.language;
    thread::spawn(move || {
        let abort = Abort::default();
        let mut translated = String::new();
        let mut failure = None;
        assistant.run(&target, &request, &language, &abort, &mut |event| {
            match event {
                AssistantEvent::Text { text } => translated.push_str(&text),
                AssistantEvent::Failed { failure: reported } => failure = Some(reported),
                AssistantEvent::Finished => {}
            };
        });
        if failure.is_some() || translated.trim().is_empty() {
            engine.fail_translation(&post);
        } else {
            engine.finish_translation(&post, translated.trim().to_owned());
        }
    });
    Ok(())
}

#[tauri::command]
pub fn cancel_assistant(assistant: State<'_, Arc<Helper>>) {
    assistant.cancel();
}

#[tauri::command(async)]
pub fn capture(
    address: String,
    body: String,
    webview: Webview,
    accounts: State<'_, Arc<Accounts>>,
) {
    let Some(engine) = accounts.of_webview(webview.label()) else {
        log::warn!("a captured response arrived from an unknown window");
        return;
    };
    engine.capture(&address, &body);
}

#[tauri::command]
pub fn switch_account(identifier: String, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    accounts.switch(&identifier).map_err(describe)
}

#[tauri::command]
pub fn add_account(accounts: State<'_, Arc<Accounts>>) -> Outcome {
    accounts.add().map_err(describe)
}

#[tauri::command]
pub fn sign_out_account(identifier: String, accounts: State<'_, Arc<Accounts>>) -> Outcome {
    accounts.sign_out(&identifier).map_err(describe)
}

#[tauri::command]
pub fn show_window(
    landing: Landing,
    accounts: State<'_, Arc<Accounts>>,
    handle: AppHandle,
) -> Outcome {
    crate::tray::close(&handle);
    accounts.active().show(landing).map_err(describe)
}

#[tauri::command]
pub fn pause_updates(accounts: State<'_, Arc<Accounts>>, handle: AppHandle) {
    crate::tray::close(&handle);
    accounts.active().pause_updates();
}

#[tauri::command]
pub fn resume_updates(accounts: State<'_, Arc<Accounts>>, handle: AppHandle) {
    crate::tray::close(&handle);
    accounts.active().resume_updates();
}

#[tauri::command]
pub fn close_app(handle: AppHandle) {
    handle.exit(0);
}

#[tauri::command]
pub fn painted(startup: State<'_, Startup>) {
    startup.painted();
}

#[cfg(test)]
mod tests {
    use super::*;

    type ExportCommand =
        fn(Vec<PostIdentifier>, ExportFormat, State<'_, Arc<Accounts>>) -> Result<String, String>;
    type TranslateCommand = fn(
        PostIdentifier,
        State<'_, Arc<Accounts>>,
        State<'_, Arc<Helper>>,
    ) -> Result<(), AssistantFailure>;
    type RunCommand = fn(
        AssistantTask,
        Channel<AssistantEvent>,
        State<'_, Arc<Accounts>>,
        State<'_, Arc<Helper>>,
    ) -> Result<(), AssistantFailure>;

    #[test]
    fn every_command_accepts_its_managed_state() {
        let _: fn(State<'_, Arc<Accounts>>) -> Published = snapshot;
        let _: fn(State<'_, Arc<Accounts>>) -> Outcome = sign_in;
        let _: fn(State<'_, Arc<Accounts>>) -> Outcome = cancel_sign_in;
        let _: fn(State<'_, Arc<Accounts>>) = load_more;
        let _: fn(Surface, State<'_, Arc<Accounts>>) -> Outcome = open;
        let _: fn(Vec<Surface>, State<'_, Arc<Accounts>>) = keep;
        let _: fn(Action, State<'_, Arc<Accounts>>) = act;
        let _: fn(PostIdentifier, State<'_, Arc<Accounts>>, AppHandle) -> Outcome = browse;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Option<Portrait> = portrait;
        let _: ExportCommand = export;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Outcome = set_theme;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Outcome = set_accent;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Outcome = set_font;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Outcome = set_code_font;
        let _: fn() -> FontCatalog = fonts;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Outcome = set_text_size;
        let _: fn(Vec<String>, State<'_, Arc<Accounts>>) -> Outcome = set_disabled_plugins;
        let _: fn(State<'_, Mutex<Bridge>>) -> Option<BridgeStatus> = bridge_status;
        let _: fn(bool, State<'_, Mutex<Bridge>>) -> Outcome = set_bridge_enabled;
        let _: fn(State<'_, Mutex<Bridge>>) -> Outcome = regenerate_bridge_token;
        let _: fn(Layout, State<'_, Arc<Accounts>>) -> Outcome = set_layout;
        let _: fn(Surface, Vec<Position>, State<'_, Arc<Accounts>>) = remember_position;
        let _: fn(Surface, State<'_, Arc<Accounts>>) = acknowledge_restore;
        let _: fn(State<'_, Arc<Accounts>>) = open_digest;
        let _: fn(State<'_, Arc<Accounts>>) = close_digest;
        let _: fn(DigestRules, State<'_, Arc<Accounts>>) -> Outcome = set_digest_rules;
        let _: fn(State<'_, Arc<Accounts>>) -> Outcome = mark_digest_seen;
        let _: fn(FilterSettings, State<'_, Arc<Accounts>>) -> Outcome = set_filters;
        let _: fn(State<'_, Arc<Accounts>>) -> FilterPreview = filter_preview;
        let _: fn(String, Vec<String>, State<'_, Arc<Accounts>>) = set_words;
        let _: fn(String, bool, State<'_, Arc<Accounts>>) -> Outcome = set_hidden;
        let _: fn(String, bool, State<'_, Arc<Accounts>>) -> Outcome = set_muted;
        let _: fn(State<'_, Arc<Accounts>>) = record_article;
        let _: fn(String, State<'_, Arc<Accounts>>) = filter_history;
        let _: fn(State<'_, Arc<Accounts>>) -> Outcome = clear_history;
        let _: fn(bool, State<'_, Arc<Accounts>>) -> Outcome = set_history_paused;
        let _: fn(PostIdentifier, bool, State<'_, Arc<Accounts>>) = set_collapsed;
        let _: fn(State<'_, Arc<Accounts>>) -> Outcome = finish_onboarding;
        let _: fn(AssistantSettings, State<'_, Arc<Accounts>>) -> Outcome = set_assistant;
        let _: fn(State<'_, Arc<Accounts>>) -> Outcome = consent_assistant;
        let _: fn() -> Result<bool, AssistantFailure> = assistant_key;
        let _: fn(String) -> Result<(), AssistantFailure> = save_assistant_key;
        let _: fn() -> Result<(), AssistantFailure> = delete_assistant_key;
        let _: RunCommand = run_assistant;
        let _: TranslateCommand = translate_post;
        let _: fn(State<'_, Arc<Helper>>) = cancel_assistant;
        let _: fn(String, String, Webview, State<'_, Arc<Accounts>>) = capture;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Outcome = switch_account;
        let _: fn(State<'_, Arc<Accounts>>) -> Outcome = add_account;
        let _: fn(String, State<'_, Arc<Accounts>>) -> Outcome = sign_out_account;
        let _: fn(Landing, State<'_, Arc<Accounts>>, AppHandle) -> Outcome = show_window;
        let _: fn(State<'_, Arc<Accounts>>, AppHandle) = pause_updates;
        let _: fn(State<'_, Arc<Accounts>>, AppHandle) = resume_updates;
        let _: fn(AppHandle) = close_app;
        let _: fn(State<'_, Startup>) = painted;
    }

    #[test]
    fn only_the_hidden_window_of_an_account_may_hand_over_a_captured_response() {
        let site = include_str!("../capabilities/site.json");
        let interface = include_str!("../capabilities/interface.json");
        assert!(site.contains(&format!("\"{}-*\"", basalt_engine::SITE)));
        assert!(site.contains("allow-capture"));
        assert!(!interface.contains("allow-capture"));
    }

    #[test]
    fn the_menu_bar_popover_may_only_do_what_its_rows_offer() {
        let tray = include_str!("../capabilities/tray.json");
        for permission in [
            "allow-snapshot",
            "allow-show-window",
            "allow-pause-updates",
            "allow-resume-updates",
            "allow-close-app",
        ] {
            assert!(tray.contains(permission));
        }
        for permission in [
            "allow-act",
            "allow-sign-in",
            "allow-browse",
            "allow-open",
            "allow-set-filters",
            "allow-run-assistant",
        ] {
            assert!(!tray.contains(permission));
        }
    }

    #[test]
    fn opening_a_screen_from_the_menu_bar_is_not_offered_to_the_site() {
        let site = include_str!("../capabilities/site.json");
        for permission in [
            "allow-show-window",
            "allow-pause-updates",
            "allow-resume-updates",
        ] {
            assert!(!site.contains(permission));
        }
    }

    #[test]
    fn reading_linked_articles_is_available_only_to_the_interface() {
        let interface = include_str!("../capabilities/interface.json");
        let site = include_str!("../capabilities/site.json");
        for permission in ["allow-read-article", "allow-export-article"] {
            assert!(interface.contains(permission));
            assert!(!site.contains(permission));
        }
    }

    #[test]
    fn appearance_preferences_are_available_only_to_the_interface() {
        let interface = include_str!("../capabilities/interface.json");
        let site = include_str!("../capabilities/site.json");
        for permission in [
            "allow-set-accent",
            "allow-set-font",
            "allow-set-code-font",
            "allow-fonts",
            "allow-set-text-size",
            "allow-set-disabled-plugins",
            "allow-set-hidden",
            "allow-set-muted",
            "allow-set-collapsed",
            "allow-remember-position",
            "allow-acknowledge-restore",
            "allow-keep",
            "allow-record-article",
            "allow-filter-history",
            "allow-clear-history",
            "allow-set-history-paused",
            "allow-open-digest",
            "allow-close-digest",
            "allow-set-digest-rules",
            "allow-mark-digest-seen",
            "allow-portrait",
            "allow-set-assistant",
            "allow-consent-assistant",
            "allow-assistant-key",
            "allow-save-assistant-key",
            "allow-delete-assistant-key",
            "allow-run-assistant",
            "allow-cancel-assistant",
            "allow-close-app",
            "allow-painted",
        ] {
            assert!(interface.contains(permission));
            assert!(!site.contains(permission));
        }
    }
}
