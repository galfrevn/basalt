#![deny(unused, dead_code)]

mod accounts;
mod bridge;
mod cache;
mod commands;
mod library;
mod media;
mod network;
#[cfg(test)]
mod permissions;
mod refresh;
mod startup;
mod stream;
mod tray;
mod video;

use accounts::Accounts;
use basalt_article::Articles;
use basalt_assistant::{Assistant, Network};
use basalt_contract::Contract;
use basalt_engine::{Engine, IMAGE_BUDGET, ImageCache, InstalledFonts, USER_AGENT, VideoStream};
use basalt_model::{Landing, Site};
use startup::Startup;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Instant;
use tauri::webview::WebviewBuilder;
use tauri::window::WindowBuilder;
use tauri::{
    App, LogicalPosition, LogicalSize, Manager, RunEvent, TitleBarStyle, WebviewUrl, WindowEvent,
};

type Core = Engine<Contract>;
type Images = ImageCache<network::Session>;
type Videos = VideoStream<stream::Stream>;
type Helper = Assistant<Network>;

const WIDTH: f64 = 1100.0;
const HEIGHT: f64 = 820.0;

fn open(app: &mut App, startup: Startup) -> Result<(), Box<dyn std::error::Error>> {
    startup.mark("setup started");
    app.manage(startup);
    let startup = app.state::<Startup>();
    let accounts = Accounts::open(app.handle().clone(), app.path().app_data_dir()?);
    startup.mark("engine ready");
    let bridge = bridge::Bridge::new(
        app.path().app_data_dir()?,
        4747,
        Arc::new(cache::Cached(Arc::clone(&accounts))),
    );
    let validating = Arc::clone(&accounts);
    thread::spawn(move || {
        if validating
            .active()
            .keep_available_fonts(&InstalledFonts)
            .is_err()
        {
            log::warn!("font fallback not saved");
        }
    });
    let images = Images::new(
        app.path().app_cache_dir()?.join("images"),
        IMAGE_BUDGET,
        |address, pixels| Contract.image(address, pixels),
        network::Session::new(),
    );
    app.manage(accounts);
    app.manage(Arc::new(Articles::default()));
    app.manage(Mutex::new(bridge));
    let videos = Videos::new(
        |variants, pixels| Contract.video(variants, pixels),
        stream::Stream::new(Contract.referrer(), USER_AGENT),
    );
    app.manage(Arc::new(images));
    app.manage(Arc::new(videos));
    app.manage(Arc::new(Helper::new(Network)));
    let window = WindowBuilder::new(app, "main")
        .title("Basalt")
        .inner_size(WIDTH, HEIGHT)
        .min_inner_size(800.0, 560.0)
        .title_bar_style(TitleBarStyle::Overlay)
        .hidden_title(true)
        .build()?;
    let interface = WebviewBuilder::new("interface", WebviewUrl::App("index.html".into()))
        .auto_resize()
        .transparent(true);
    let interface = window.add_child(
        interface,
        LogicalPosition::new(0.0, 0.0),
        LogicalSize::new(WIDTH, HEIGHT),
    )?;
    refresh::follow_display_rate(&interface);
    startup.mark("interface created");
    app.state::<Arc<Accounts>>().attach(&window)?;
    startup.mark("site attached");
    tray::install(app)?;
    startup.mark("menu bar ready");
    Ok(())
}

fn flush(accounts: &Accounts, moment: &str) {
    for engine in accounts.each() {
        if engine.flush().is_err() {
            log::warn!("reading state not saved on {moment}");
        }
    }
}

fn main() {
    let started = Instant::now();
    let outcome = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .register_asynchronous_uri_scheme_protocol(media::SCHEME, media::handle)
        .register_asynchronous_uri_scheme_protocol(video::SCHEME, video::handle)
        .setup(move |app| open(app, Startup::new(started)))
        .invoke_handler(tauri::generate_handler![
            commands::snapshot,
            commands::sign_in,
            commands::cancel_sign_in,
            commands::retry_connection,
            commands::load_more,
            commands::prefetch_images,
            commands::open,
            commands::keep,
            commands::act,
            commands::browse,
            commands::portrait,
            commands::find,
            commands::people,
            commands::export,
            commands::export_thread,
            commands::read_article,
            commands::export_article,
            commands::set_theme,
            commands::set_accent,
            commands::set_font,
            commands::set_code_font,
            commands::fonts,
            commands::set_text_size,
            commands::set_disabled_plugins,
            commands::bridge_status,
            commands::set_bridge_enabled,
            commands::regenerate_bridge_token,
            commands::set_layout,
            commands::remember_position,
            commands::acknowledge_restore,
            commands::open_digest,
            commands::close_digest,
            commands::set_digest_rules,
            commands::mark_digest_seen,
            commands::set_filters,
            commands::filter_preview,
            commands::set_words,
            commands::set_hidden,
            commands::set_muted,
            commands::record_article,
            commands::filter_history,
            commands::clear_history,
            commands::set_history_paused,
            commands::finish_onboarding,
            commands::set_collapsed,
            commands::set_assistant,
            commands::consent_assistant,
            commands::assistant_key,
            commands::save_assistant_key,
            commands::delete_assistant_key,
            commands::run_assistant,
            commands::translate_post,
            commands::cancel_assistant,
            commands::capture,
            commands::switch_account,
            commands::add_account,
            commands::sign_out_account,
            commands::show_window,
            commands::pause_updates,
            commands::resume_updates,
            commands::close_app,
            commands::painted,
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if let Some(accounts) = window.try_state::<Arc<Accounts>>() {
                    flush(&accounts, "close");
                }
                if window.label() != tray::POPOVER {
                    api.prevent_close();
                    if window.hide().is_err() {
                        log::warn!("the window stayed open");
                    }
                }
            }
            if let WindowEvent::Resized(_) = event
                && let Some(accounts) = window.try_state::<Arc<Accounts>>()
            {
                for engine in accounts.each() {
                    if engine.resize().is_err() {
                        log::warn!("site placement failed after a resize");
                    }
                }
            }
        })
        .build(tauri::generate_context!());
    let outcome = outcome.map(|app| {
        app.run(|handle, event| {
            if let RunEvent::Reopen { .. } = event
                && let Some(accounts) = handle.try_state::<Arc<Accounts>>()
                && accounts.active().show(Landing::Window).is_err()
            {
                log::warn!("the window did not open again");
            }
            if matches!(event, RunEvent::ExitRequested { .. })
                && let Some(accounts) = handle.try_state::<Arc<Accounts>>()
            {
                flush(&accounts, "exit");
            }
            if matches!(event, RunEvent::Exit)
                && let Some(bridge) = handle.try_state::<Mutex<bridge::Bridge>>()
            {
                bridge
                    .lock()
                    .unwrap_or_else(|failure| failure.into_inner())
                    .stop();
            }
        })
    });
    if outcome.is_err() {
        log::error!("basalt stopped with an error");
        std::process::exit(1);
    }
}
