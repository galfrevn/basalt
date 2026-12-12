use basalt_article::Articles;
use basalt_engine::ExportFormat;
use basalt_model::{
    Action, Article, Layout, Portrait, Position, PostIdentifier, Snapshot, Surface,
};
use std::sync::{Arc, Mutex};
use std::time::Instant;
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::Core;
use crate::bridge::{Bridge, BridgeStatus};

type Outcome = Result<(), String>;

fn describe(error: impl ToString) -> String {
    error.to_string()
}

#[tauri::command]
pub fn snapshot(engine: State<'_, Arc<Core>>) -> Snapshot {
    engine.snapshot()
}

#[tauri::command]
pub fn sign_in(engine: State<'_, Arc<Core>>) -> Outcome {
    engine.sign_in().map_err(describe)
}

#[tauri::command]
pub fn cancel_sign_in(engine: State<'_, Arc<Core>>) -> Outcome {
    engine.cancel_sign_in().map_err(describe)
}

#[tauri::command]
pub fn load_more(engine: State<'_, Arc<Core>>) {
    engine.load_more();
}

#[tauri::command]
pub fn open(surface: Surface, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.open(surface).map_err(describe)
}

#[tauri::command]
pub fn act(action: Action, engine: State<'_, Arc<Core>>) {
    engine.act(action);
}

#[tauri::command]
pub fn browse(post: PostIdentifier, engine: State<'_, Arc<Core>>, handle: AppHandle) -> Outcome {
    let permalink = engine
        .permalink(&post)
        .ok_or_else(|| String::from("the post is no longer in a feed"))?;
    handle
        .opener()
        .open_url(permalink, None::<&str>)
        .map_err(describe)
}

#[tauri::command]
pub fn portrait(handle: String, engine: State<'_, Arc<Core>>) -> Option<Portrait> {
    engine.portrait(&handle)
}

#[tauri::command]
pub fn export(
    identifiers: Vec<PostIdentifier>,
    format: ExportFormat,
    engine: State<'_, Arc<Core>>,
) -> Result<String, String> {
    engine.export(&identifiers, format).map_err(describe)
}

#[tauri::command]
pub fn export_thread(engine: State<'_, Arc<Core>>) -> Result<String, String> {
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
pub fn set_theme(theme: String, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.set_theme(theme).map_err(describe)
}

#[tauri::command]
pub fn set_accent(accent: String, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.set_accent(accent).map_err(describe)
}

#[tauri::command]
pub fn set_font(font: String, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.set_font(font).map_err(describe)
}

#[tauri::command]
pub fn set_text_size(text_size: String, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.set_text_size(text_size).map_err(describe)
}

#[tauri::command]
pub fn set_disabled_plugins(
    disabled_plugins: Vec<String>,
    engine: State<'_, Arc<Core>>,
) -> Outcome {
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
pub fn set_layout(layout: Layout, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.set_layout(layout).map_err(describe)
}

#[tauri::command]
pub fn remember_position(surface: Surface, positions: Vec<Position>, engine: State<'_, Arc<Core>>) {
    engine.remember_position(surface, positions);
}

#[tauri::command]
pub fn acknowledge_restore(surface: Surface, engine: State<'_, Arc<Core>>) {
    engine.acknowledge_restore(surface);
}

#[tauri::command]
pub fn set_words(source: String, words: Vec<String>, engine: State<'_, Arc<Core>>) {
    engine.set_words(source, words);
}

#[tauri::command]
pub fn set_hidden(identifier: String, is_hidden: bool, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.set_hidden(identifier, is_hidden).map_err(describe)
}

#[tauri::command]
pub fn set_muted(handle: String, is_muted: bool, engine: State<'_, Arc<Core>>) -> Outcome {
    engine.set_muted(handle, is_muted).map_err(describe)
}

#[tauri::command(async)]
pub fn capture(address: String, body: String, engine: State<'_, Arc<Core>>) {
    engine.capture(&address, &body);
}

#[cfg(test)]
mod tests {
    use super::*;

    type ExportCommand =
        fn(Vec<PostIdentifier>, ExportFormat, State<'_, Arc<Core>>) -> Result<String, String>;

    #[test]
    fn every_command_accepts_its_managed_state() {
        let _: fn(State<'_, Arc<Core>>) -> Snapshot = snapshot;
        let _: fn(State<'_, Arc<Core>>) -> Outcome = sign_in;
        let _: fn(State<'_, Arc<Core>>) -> Outcome = cancel_sign_in;
        let _: fn(State<'_, Arc<Core>>) = load_more;
        let _: fn(Surface, State<'_, Arc<Core>>) -> Outcome = open;
        let _: fn(Action, State<'_, Arc<Core>>) = act;
        let _: fn(PostIdentifier, State<'_, Arc<Core>>, AppHandle) -> Outcome = browse;
        let _: fn(String, State<'_, Arc<Core>>) -> Option<Portrait> = portrait;
        let _: ExportCommand = export;
        let _: fn(String, State<'_, Arc<Core>>) -> Outcome = set_theme;
        let _: fn(String, State<'_, Arc<Core>>) -> Outcome = set_accent;
        let _: fn(String, State<'_, Arc<Core>>) -> Outcome = set_font;
        let _: fn(String, State<'_, Arc<Core>>) -> Outcome = set_text_size;
        let _: fn(Vec<String>, State<'_, Arc<Core>>) -> Outcome = set_disabled_plugins;
        let _: fn(State<'_, Mutex<Bridge>>) -> Option<BridgeStatus> = bridge_status;
        let _: fn(bool, State<'_, Mutex<Bridge>>) -> Outcome = set_bridge_enabled;
        let _: fn(State<'_, Mutex<Bridge>>) -> Outcome = regenerate_bridge_token;
        let _: fn(Layout, State<'_, Arc<Core>>) -> Outcome = set_layout;
        let _: fn(Surface, Vec<Position>, State<'_, Arc<Core>>) = remember_position;
        let _: fn(Surface, State<'_, Arc<Core>>) = acknowledge_restore;
        let _: fn(String, Vec<String>, State<'_, Arc<Core>>) = set_words;
        let _: fn(String, bool, State<'_, Arc<Core>>) -> Outcome = set_hidden;
        let _: fn(String, bool, State<'_, Arc<Core>>) -> Outcome = set_muted;
        let _: fn(String, String, State<'_, Arc<Core>>) = capture;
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
            "allow-set-text-size",
            "allow-set-disabled-plugins",
            "allow-set-hidden",
            "allow-set-muted",
            "allow-remember-position",
            "allow-acknowledge-restore",
            "allow-portrait",
        ] {
            assert!(interface.contains(permission));
            assert!(!site.contains(permission));
        }
    }
}
