#![deny(unused, dead_code)]

mod bridge;
mod cache;
mod commands;
mod library;

use basalt_assistant::{Assistant, Network};
use basalt_contract::Contract;
use basalt_engine::Engine;
use std::sync::{Arc, Mutex};
use tauri::utils::config::WindowEffectsConfig;
use tauri::webview::WebviewBuilder;
use tauri::window::{Effect, EffectState, EffectsBuilder, WindowBuilder};
use tauri::{
    App, LogicalPosition, LogicalSize, Manager, RunEvent, TitleBarStyle, WebviewUrl, WindowEvent,
};

type Core = Engine<Contract>;
type Helper = Assistant<Network>;

const WIDTH: f64 = 1100.0;
const HEIGHT: f64 = 820.0;

fn effects() -> WindowEffectsConfig {
    EffectsBuilder::new()
        .effects([Effect::LiquidGlassRegular, Effect::UnderWindowBackground])
        .state(EffectState::FollowsWindowActiveState)
        .build()
}

fn open(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let engine = Arc::new(Core::new(
        Contract,
        app.handle().clone(),
        app.path().app_data_dir()?,
    ));
    let bridge = bridge::Bridge::new(
        app.path().app_data_dir()?,
        4747,
        Arc::new(cache::Cached(Arc::clone(&engine))),
    );
    app.manage(engine);
    app.manage(Mutex::new(bridge));
    app.manage(Arc::new(Helper::new(Network)));
    let window = WindowBuilder::new(app, "main")
        .title("Basalt")
        .inner_size(WIDTH, HEIGHT)
        .min_inner_size(800.0, 560.0)
        .title_bar_style(TitleBarStyle::Overlay)
        .hidden_title(true)
        .transparent(true)
        .effects(effects())
        .build()?;
    let interface = WebviewBuilder::new("interface", WebviewUrl::App("index.html".into()))
        .auto_resize()
        .transparent(true);
    window.add_child(
        interface,
        LogicalPosition::new(0.0, 0.0),
        LogicalSize::new(WIDTH, HEIGHT),
    )?;
    app.state::<Arc<Core>>().attach(&window)?;
    Ok(())
}

fn main() {
    let outcome = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .setup(open)
        .invoke_handler(tauri::generate_handler![
            commands::snapshot,
            commands::sign_in,
            commands::cancel_sign_in,
            commands::load_more,
            commands::open,
            commands::act,
            commands::browse,
            commands::portrait,
            commands::export,
            commands::export_thread,
            commands::set_theme,
            commands::set_accent,
            commands::set_font,
            commands::set_text_size,
            commands::set_disabled_plugins,
            commands::bridge_status,
            commands::set_bridge_enabled,
            commands::regenerate_bridge_token,
            commands::set_layout,
            commands::remember_position,
            commands::acknowledge_restore,
            commands::set_words,
            commands::set_hidden,
            commands::set_muted,
            commands::read_article,
            commands::filter_history,
            commands::clear_history,
            commands::set_history_paused,
            commands::set_assistant,
            commands::consent_assistant,
            commands::assistant_key,
            commands::save_assistant_key,
            commands::delete_assistant_key,
            commands::run_assistant,
            commands::cancel_assistant,
            commands::capture,
        ])
        .on_window_event(|window, event| {
            if matches!(event, WindowEvent::CloseRequested { .. })
                && let Some(engine) = window.try_state::<Arc<Core>>()
            {
                if engine.flush_positions().is_err() {
                    log::warn!("reading position not saved on close");
                }
                if engine.flush_history().is_err() {
                    log::warn!("history not saved on close");
                }
            }
            if let WindowEvent::Resized(_) = event
                && let Some(engine) = window.try_state::<Arc<Core>>()
                && engine.resize().is_err()
            {
                log::warn!("site placement failed after a resize");
            }
        })
        .build(tauri::generate_context!());
    let outcome = outcome.map(|app| {
        app.run(|handle, event| {
            if matches!(event, RunEvent::ExitRequested { .. })
                && let Some(engine) = handle.try_state::<Arc<Core>>()
            {
                if engine.flush_positions().is_err() {
                    log::warn!("reading position not saved on exit");
                }
                if engine.flush_history().is_err() {
                    log::warn!("history not saved on exit");
                }
            }
        })
    });
    if outcome.is_err() {
        log::error!("basalt stopped with an error");
        std::process::exit(1);
    }
}
