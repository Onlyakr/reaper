use tauri::image::Image;
use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Wry};

use crate::popover;

const OPEN: &str = "open";
const SETTINGS: &str = "settings";
const QUIT: &str = "quit";

pub const OPEN_SETTINGS: &str = "open-settings";

/// 36 px for Retina; tray-icon scales it to the 18 pt menu bar height.
const TEMPLATE_ICON: &[u8] = include_bytes!("../../design/brand/menubarTemplate@2x.png");

/// The menu bar icon: left click opens or focuses the window (toggles the popover in Menu bar
/// only mode), right click shows the menu.
pub fn install(app: &AppHandle) -> tauri::Result<TrayIcon> {
    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, OPEN, "Open Reaper", true, None::<&str>)?,
            &MenuItem::with_id(app, SETTINGS, "Settings…", true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, QUIT, "Quit Reaper", true, None::<&str>)?,
        ],
    )?;
    TrayIconBuilder::with_id(popover::TRAY_ID)
        .icon_templated(Image::from_bytes(TEMPLATE_ICON)?)
        .tooltip("Reaper")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(on_icon_event)
        .on_menu_event(on_menu_event)
        .build(app)
}

fn on_icon_event(tray: &TrayIcon<Wry>, event: TrayIconEvent) {
    if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        rect,
        ..
    } = event
    {
        popover::on_tray_click(tray.app_handle(), rect);
    }
}

fn on_menu_event(app: &AppHandle, event: MenuEvent) {
    match event.id().as_ref() {
        OPEN => popover::show(app, None),
        SETTINGS => {
            popover::show(app, None);
            if let Err(error) = app.emit(OPEN_SETTINGS, ()) {
                eprintln!("reaper: could not open Settings: {error}");
            }
        }
        QUIT => app.exit(0),
        _ => {}
    }
}
