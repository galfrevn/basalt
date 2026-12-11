#![deny(unused, dead_code)]

mod commands;

use basalt_contract::Contract;
use basalt_engine::Engine;
use tauri::utils::config::{WindowEffect, WindowEffectState, WindowEffectsConfig};
use tauri::webview::WebviewBuilder;
use tauri::window::WindowBuilder;
use tauri::{App, LogicalPosition, LogicalSize, Manager, TitleBarStyle, WebviewUrl, WindowEvent};

type Core = Engine<Contract>;

const WIDTH: f64 = 1100.0;
const HEIGHT: f64 = 820.0;

fn effects() -> WindowEffectsConfig {
    WindowEffectsConfig {
        effects: vec![
            WindowEffect::LiquidGlassRegular,
            WindowEffect::UnderWindowBackground,
        ],
        state: Some(WindowEffectState::FollowsWindowActiveState),
        radius: None,
        color: None,
        interactive: false,
    }
}

fn open(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let window = WindowBuilder::new(app, "main")
        .title("Basalt")
        .inner_size(WIDTH, HEIGHT)
        .min_inner_size(720.0, 560.0)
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
    let engine = Core::new(Contract, app.handle().clone(), app.path().app_data_dir()?);
    engine.attach(&window)?;
    app.manage(engine);
    Ok(())
}

fn main() {
    let outcome = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_log::Builder::new().build())
        .setup(open)
        .invoke_handler(tauri::generate_handler![
            commands::snapshot,
            commands::sign_in,
            commands::cancel_sign_in,
            commands::load_more,
            commands::open,
            commands::set_theme,
            commands::set_words,
            commands::capture,
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::Resized(_) = event
                && let Some(engine) = window.try_state::<Core>()
                && engine.resize().is_err()
            {
                log::warn!("site placement failed after a resize");
            }
        })
        .run(tauri::generate_context!());
    if outcome.is_err() {
        log::error!("basalt stopped with an error");
        std::process::exit(1);
    }
}
