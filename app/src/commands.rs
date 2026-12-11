use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use basalt_model::{PostIdentifier, Snapshot};
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;

use crate::Core;

type Outcome = Result<(), String>;

fn describe(error: impl ToString) -> String {
    error.to_string()
}

#[tauri::command]
pub fn snapshot(engine: State<'_, Core>) -> Snapshot {
    engine.snapshot()
}

#[tauri::command]
pub fn sign_in(engine: State<'_, Core>) -> Outcome {
    engine.sign_in().map_err(describe)
}

#[tauri::command]
pub fn cancel_sign_in(engine: State<'_, Core>) -> Outcome {
    engine.cancel_sign_in().map_err(describe)
}

#[tauri::command]
pub fn load_more(engine: State<'_, Core>) -> Outcome {
    engine.load_more().map_err(describe)
}

#[tauri::command]
pub fn open(post: PostIdentifier, engine: State<'_, Core>, handle: AppHandle) -> Outcome {
    let permalink = engine
        .permalink(&post)
        .ok_or_else(|| String::from("the post is no longer in the timeline"))?;
    handle
        .opener()
        .open_url(permalink, None::<&str>)
        .map_err(describe)
}

#[tauri::command]
pub fn set_theme(theme: String, engine: State<'_, Core>) -> Outcome {
    engine.set_theme(theme).map_err(describe)
}

#[tauri::command]
pub fn set_words(source: String, words: Vec<String>, engine: State<'_, Core>) {
    engine.set_words(source, words);
}

#[tauri::command(async)]
pub fn capture(address: String, body: String, engine: State<'_, Core>) {
    record(&body);
    engine.capture(&address, &body);
}

fn record(body: &str) {
    let Some(folder) = std::env::var_os("BASALT_RECORD").map(PathBuf::from) else {
        return;
    };
    let moment = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis())
        .unwrap_or_default();
    let written = fs::create_dir_all(&folder)
        .and_then(|()| fs::write(folder.join(format!("{moment}.json")), body));
    if written.is_err() {
        log::warn!("recording failed");
    }
}
