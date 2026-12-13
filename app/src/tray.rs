use std::sync::Arc;

use basalt_engine::{MenuBarItem, ScreenBounds};
use basalt_model::Landing;
use tauri::image::Image;
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    App, AppHandle, LogicalPosition, LogicalSize, Manager, Webview, WebviewUrl,
    WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::accounts::Accounts;

pub const POPOVER: &str = "tray";

const PAGE: &str = "tray.html";

const MARK: &[u8] = include_bytes!("../icons/tray.png");

fn shortcut() -> Shortcut {
    Shortcut::new(Some(Modifiers::ALT), Code::Space)
}

pub fn install(app: &App) -> Result<(), Box<dyn std::error::Error>> {
    let popover = WebviewWindowBuilder::new(app, POPOVER, WebviewUrl::App(PAGE.into()))
        .inner_size(1.0, 1.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .resizable(false)
        .shadow(true)
        .visible(false)
        .focused(false)
        .build()?;
    crate::refresh::follow_display_rate(popover.as_ref());
    popover.on_window_event({
        let popover = popover.clone();
        move |event| {
            if matches!(event, WindowEvent::Focused(false)) && popover.hide().is_err() {
                log::warn!("the menu bar popover stayed open");
            }
        }
    });
    let item = TrayIconBuilder::with_id(POPOVER)
        .icon_templated(Image::from_bytes(MARK)?)
        .tooltip("Basalt")
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|item, event| {
            let TrayIconEvent::Click {
                rect,
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            else {
                return;
            };
            let handle = item.app_handle();
            let factor = scale(handle);
            if toggle(
                handle,
                rect.position.to_logical(factor),
                rect.size.to_logical(factor),
            )
            .is_err()
            {
                log::warn!("the menu bar popover did not open");
            }
        })
        .build(app)?;
    app.state::<Arc<Accounts>>().watch_menu_bar(move |count| {
        if item.set_title(count).is_err() {
            log::warn!("the menu bar count was not drawn");
        }
    });
    app.global_shortcut()
        .on_shortcut(shortcut(), move |handle, _, event| {
            if event.state != ShortcutState::Pressed {
                return;
            }
            if handle
                .state::<Arc<Accounts>>()
                .active()
                .show(Landing::Window)
                .is_err()
            {
                log::warn!("the window did not open from the shortcut");
            }
        })?;
    Ok(())
}

pub fn close(handle: &AppHandle) {
    if let Some(popover) = handle.get_webview_window(POPOVER)
        && popover.hide().is_err()
    {
        log::warn!("the menu bar popover stayed open");
    }
}

fn scale(handle: &AppHandle) -> f64 {
    handle
        .get_webview_window(POPOVER)
        .and_then(|window| window.scale_factor().ok())
        .unwrap_or(1.0)
}

fn toggle(
    handle: &AppHandle,
    position: LogicalPosition<f64>,
    size: LogicalSize<f64>,
) -> Result<(), Box<dyn std::error::Error>> {
    let popover = handle
        .get_webview_window(POPOVER)
        .ok_or("the menu bar popover is missing")?;
    if popover.is_visible()? {
        popover.hide()?;
        return Ok(());
    }
    let screen = screen(handle, position)?;
    let placed = handle.state::<Arc<Accounts>>().active().popover(
        MenuBarItem {
            center: position.x + size.width / 2.0,
            bottom: position.y + size.height,
        },
        screen,
    );
    popover.set_size(LogicalSize::new(placed.width, placed.height))?;
    popover.set_position(LogicalPosition::new(placed.left, placed.top))?;
    popover.show()?;
    popover.set_focus()?;
    AsRef::<Webview>::as_ref(&popover).set_focus()?;
    Ok(())
}

fn screen(
    handle: &AppHandle,
    position: LogicalPosition<f64>,
) -> Result<ScreenBounds, Box<dyn std::error::Error>> {
    let factor = scale(handle);
    let monitor = handle
        .monitor_from_point(position.x * factor, position.y * factor)?
        .or(handle.primary_monitor()?)
        .ok_or("no screen holds the menu bar")?;
    let left = f64::from(monitor.position().x) / factor;
    Ok(ScreenBounds {
        left,
        right: left + f64::from(monitor.size().width) / factor,
    })
}
