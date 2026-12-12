use basalt_engine::ExportFormat;
use basalt_model::{Action, Layout, PostIdentifier, Snapshot, Surface};
use std::sync::{Arc, Mutex};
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
pub fn export(
    identifiers: Vec<PostIdentifier>,
    format: ExportFormat,
    engine: State<'_, Arc<Core>>,
) -> Result<String, String> {
    engine.export(&identifiers, format).map_err(describe)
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
pub fn set_bridge_enabled(
    is_enabled: bool,
    bridge: State<'_, Mutex<Bridge>>,
    engine: State<'_, Arc<Core>>,
) -> Outcome {
    let mut bridge = bridge.lock().unwrap_or_else(|failure| failure.into_inner());
    if is_enabled {
        bridge.start().map_err(describe)?;
        if let Err(failure) = engine.set_bridge_enabled(true) {
            bridge.stop();
            return Err(describe(failure));
        }
    } else {
        crate::bridge::disable(&mut bridge, || engine.set_bridge_enabled(false))
            .map_err(describe)?;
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
pub fn set_words(source: String, words: Vec<String>, engine: State<'_, Arc<Core>>) {
    engine.set_words(source, words);
}

#[tauri::command]
pub fn set_hidden(identifier: String, is_hidden: bool, engine: State<'_, Core>) -> Outcome {
    engine.set_hidden(identifier, is_hidden).map_err(describe)
}

#[tauri::command]
pub fn set_muted(handle: String, is_muted: bool, engine: State<'_, Core>) -> Outcome {
    engine.set_muted(handle, is_muted).map_err(describe)
}

#[tauri::command(async)]
pub fn capture(address: String, body: String, engine: State<'_, Arc<Core>>) {
    engine.capture(&address, &body);
}

#[cfg(test)]
mod tests {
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
        ] {
            assert!(interface.contains(permission));
            assert!(!site.contains(permission));
        }
    }
}
