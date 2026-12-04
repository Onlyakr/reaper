use tauri::image::Image;
use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Wry};

use crate::{popover, updates};

const OPEN: &str = "open";
const SETTINGS: &str = "settings";
const CHECK_FOR_UPDATES: &str = "check-for-updates";
const QUIT: &str = "quit";
/// The app menu's own id, so a tray click is never handled twice by the app-wide handler.
const APP_MENU_CHECK_FOR_UPDATES: &str = "app-menu-check-for-updates";
const CHECK_FOR_UPDATES_LABEL: &str = "Check for Updates…";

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
            &MenuItem::with_id(
                app,
                CHECK_FOR_UPDATES,
                CHECK_FOR_UPDATES_LABEL,
                true,
                None::<&str>,
            )?,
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
        CHECK_FOR_UPDATES => check_for_updates(app),
        QUIT => app.exit(0),
        _ => {}
    }
}

/// The macOS default menu with "Check for Updates…" after "About Reaper", where Mac users
/// look for it. Menu bar only mode has no app menu; the tray menu has the same item.
pub fn install_app_menu(app: &AppHandle) -> tauri::Result<()> {
    let menu = Menu::default(app)?;
    if let Some(app_menu) = menu
        .items()?
        .first()
        .and_then(|item| item.as_submenu().cloned())
    {
        let item = MenuItem::with_id(
            app,
            APP_MENU_CHECK_FOR_UPDATES,
            CHECK_FOR_UPDATES_LABEL,
            true,
            None::<&str>,
        )?;
        app_menu.insert(&item, 1)?;
    }
    app.set_menu(menu)?;
    app.on_menu_event(|app, event| {
        if event.id().as_ref() == APP_MENU_CHECK_FOR_UPDATES {
            check_for_updates(app);
        }
    });
    Ok(())
}

/// Shows the window, then lets the UI run the check, so the prompt or toast lands in view.
fn check_for_updates(app: &AppHandle) {
    popover::show(app, None);
    if let Err(error) = app.emit(updates::CHECK_FOR_UPDATES, ()) {
        eprintln!("reaper: could not check for updates: {error}");
    }
}
