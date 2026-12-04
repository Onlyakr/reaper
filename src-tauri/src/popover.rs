use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::time::{Duration, Instant};

use tauri::window::Color;
use tauri::{
    ActivationPolicy, AppHandle, LogicalSize, Manager, PhysicalPosition, Rect, Theme,
    TitleBarStyle, WebviewWindow,
};

pub const MAIN_WINDOW: &str = "main";
pub const TRAY_ID: &str = "reaper";

/// Gap between the menu bar and the top of the window, in points.
const GAP_BELOW_ICON: f64 = 4.0;
/// Clicking the tray icon while the window is open blurs it first, then delivers the click.
/// A hide this recent means the click was the one that closed it, so it must not reopen.
const REOPEN_DEBOUNCE: Duration = Duration::from_millis(300);

/// Normal mode size, and the popover size in Menu bar only mode (DESIGN.md, Window).
const NORMAL_SIZE: (f64, f64) = (480.0, 640.0);
const POPOVER_SIZE: (f64, f64) = (420.0, 560.0);

/// The opaque window colours from DESIGN.md: Ink in dark, porcelain in light.
const INK: Color = Color(0x11, 0x11, 0x13, 0xff);
const PORCELAIN: Color = Color(0xfa, 0xfa, 0xfa, 0xff);

/// Which window mode Reaper is in, and, in Menu bar only mode, the popover's blur state:
/// it hides on blur, except while an admin dialog is open.
#[derive(Default)]
pub struct Popover {
    menu_bar_only: AtomicBool,
    hidden_by_blur_at: Mutex<Option<Instant>>,
    held_open: AtomicUsize,
}

/// Keeps the window from hiding on blur while it lives. The macOS admin dialog takes focus;
/// the window stays up behind it so the Kill's outcome toast is in view when it closes.
pub struct HoldOpen<'a>(&'a Popover);

impl Drop for HoldOpen<'_> {
    fn drop(&mut self) {
        self.0.held_open.fetch_sub(1, Ordering::SeqCst);
    }
}

impl Popover {
    pub fn is_menu_bar_only(&self) -> bool {
        self.menu_bar_only.load(Ordering::SeqCst)
    }

    pub fn hold_open(&self) -> HoldOpen<'_> {
        self.held_open.fetch_add(1, Ordering::SeqCst);
        HoldOpen(self)
    }

    fn is_held_open(&self) -> bool {
        self.held_open.load(Ordering::SeqCst) > 0
    }

    fn mark_hidden_by_blur(&self) {
        if let Ok(mut at) = self.hidden_by_blur_at.lock() {
            *at = Some(Instant::now());
        }
    }

    fn just_hidden_by_blur(&self) -> bool {
        self.hidden_by_blur_at
            .lock()
            .ok()
            .and_then(|at| *at)
            .is_some_and(|at| at.elapsed() < REOPEN_DEBOUNCE)
    }
}

/// An axis-aligned rectangle in physical pixels.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct PixelRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// Top-left corner for the window: centered under the icon, `gap` below it, kept inside the
/// work area so an icon near a screen edge does not push the window off screen.
pub fn origin_under(
    icon: PixelRect,
    window: (f64, f64),
    work_area: PixelRect,
    gap: f64,
) -> (i32, i32) {
    let (width, height) = window;
    let x = icon.x + icon.width / 2.0 - width / 2.0;
    let y = icon.y + icon.height + gap;
    let max_x = (work_area.x + work_area.width - width).max(work_area.x);
    let max_y = (work_area.y + work_area.height - height).max(work_area.y);
    (
        x.clamp(work_area.x, max_x).round() as i32,
        y.clamp(work_area.y, max_y).round() as i32,
    )
}

fn main_window(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window(MAIN_WINDOW)
}

fn tray_rect(app: &AppHandle) -> Option<Rect> {
    app.tray_by_id(TRAY_ID)?.rect().ok().flatten()
}

fn place_under(window: &WebviewWindow, icon: Rect) -> tauri::Result<()> {
    let scale = window.scale_factor()?;
    let position = icon.position.to_physical::<f64>(scale);
    let size = icon.size.to_physical::<f64>(scale);
    let icon = PixelRect {
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
    };
    let center_x = icon.x + icon.width / 2.0;
    let monitor = window
        .app_handle()
        .monitor_from_point(center_x, icon.y)?
        .or(window.current_monitor()?);
    let Some(monitor) = monitor else {
        return Ok(());
    };
    let area = monitor.work_area();
    let work_area = PixelRect {
        x: f64::from(area.position.x),
        y: f64::from(area.position.y),
        width: f64::from(area.size.width),
        height: f64::from(area.size.height),
    };
    let window_size = window.outer_size()?;
    let (x, y) = origin_under(
        icon,
        (f64::from(window_size.width), f64::from(window_size.height)),
        work_area,
        GAP_BELOW_ICON * monitor.scale_factor(),
    );
    window.set_position(PhysicalPosition::new(x, y))
}

pub fn background_for(theme: Theme) -> Color {
    match theme {
        Theme::Light => PORCELAIN,
        _ => INK,
    }
}

/// Paints the window in the colour for the current appearance, so the first frame before the
/// page loads is never white. Called at startup and on every appearance change.
pub fn paint_background(window: &WebviewWindow) {
    let theme = window.theme().unwrap_or(Theme::Dark);
    if let Err(error) = window.set_background_color(Some(background_for(theme))) {
        eprintln!("reaper: could not set the window colour: {error}");
    }
}

/// Switches between a normal window with a Dock icon and the Menu bar only popover, at runtime.
pub fn apply_mode(app: &AppHandle, menu_bar_only: bool) {
    app.state::<Popover>()
        .menu_bar_only
        .store(menu_bar_only, Ordering::SeqCst);
    let Some(window) = main_window(app) else {
        return;
    };
    #[cfg(target_os = "macos")]
    let policy = if menu_bar_only {
        ActivationPolicy::Accessory
    } else {
        ActivationPolicy::Regular
    };
    #[cfg(target_os = "macos")]
    if let Err(error) = app.set_activation_policy(policy) {
        eprintln!("reaper: could not change the activation policy: {error}");
    }
    let (width, height) = if menu_bar_only {
        POPOVER_SIZE
    } else {
        NORMAL_SIZE
    };
    // Decorations first: turning them back on resets the style mask, and the overlay title
    // bar has to be applied on top of it. tao re-applies the traffic light inset on draw.
    let result = window
        .set_decorations(!menu_bar_only)
        .and_then(|()| {
            if menu_bar_only {
                Ok(())
            } else {
                window.set_title_bar_style(TitleBarStyle::Overlay)
            }
        })
        .and_then(|()| window.set_resizable(!menu_bar_only))
        .and_then(|()| window.set_always_on_top(menu_bar_only))
        .and_then(|()| window.set_visible_on_all_workspaces(menu_bar_only))
        .and_then(|()| window.set_size(LogicalSize::new(width, height)));
    if let Err(error) = result {
        eprintln!("reaper: could not change the window mode: {error}");
    }
    if !menu_bar_only && let Err(error) = window.center() {
        eprintln!("reaper: could not center the window: {error}");
    }
}

/// Brings Reaper to the front so the next key press goes to it, not to the App behind it.
/// A global shortcut or tray click does not activate an app on its own.
fn activate(app: &AppHandle) {
    let result = app.run_on_main_thread(|| {
        #[cfg(target_os = "macos")]
        if let Some(mtm) = objc2::MainThreadMarker::new() {
            let ns_app = objc2_app_kit::NSApplication::sharedApplication(mtm);
            // `activate` (macOS 14) may decline when another app is active; Reaper supports 13
            // and the user asked for it with a shortcut or a click, so take focus outright.
            #[allow(deprecated)]
            ns_app.activateIgnoringOtherApps(true);
        }
    });
    if let Err(error) = result {
        eprintln!("reaper: could not activate Reaper: {error}");
    }
}

/// Shows the window and gives it keyboard focus. In Menu bar only mode it opens under the tray
/// icon (or at `anchor` when the click gave one).
pub fn show(app: &AppHandle, anchor: Option<Rect>) {
    let Some(window) = main_window(app) else {
        return;
    };
    if app.state::<Popover>().is_menu_bar_only() {
        if let Some(icon) = anchor.or_else(|| tray_rect(app))
            && let Err(error) = place_under(&window, icon)
        {
            eprintln!("reaper: could not place the window under the tray icon: {error}");
        }
    } else {
        #[cfg(target_os = "macos")]
        if let Err(error) = app.show() {
            eprintln!("reaper: could not unhide Reaper: {error}");
        }
        if window.is_minimized().unwrap_or(false)
            && let Err(error) = window.unminimize()
        {
            eprintln!("reaper: could not restore the window: {error}");
        }
    }
    if let Err(error) = window.show() {
        eprintln!("reaper: could not show the window: {error}");
    }
    activate(app);
    if let Err(error) = window.set_focus() {
        eprintln!("reaper: could not focus the window: {error}");
    }
}

/// In normal mode this hides the whole app, so focus goes back to the App that had it.
pub fn hide(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    if !app.state::<Popover>().is_menu_bar_only() {
        if let Err(error) = app.hide() {
            eprintln!("reaper: could not hide Reaper: {error}");
        }
        return;
    }
    if let Some(window) = main_window(app)
        && let Err(error) = window.hide()
    {
        eprintln!("reaper: could not hide the window: {error}");
    }
}

/// The red close button hides the window; Reaper keeps running in the menu bar.
pub fn close(app: &AppHandle) {
    if let Some(window) = main_window(app)
        && let Err(error) = window.hide()
    {
        eprintln!("reaper: could not hide the window: {error}");
    }
}

/// Esc with nothing left to clear closes the popover. A normal window stays open.
#[tauri::command]
pub fn hide_window(app: AppHandle) {
    if app.state::<Popover>().is_menu_bar_only() {
        hide(&app);
    }
}

/// The shortcut: shows and focuses the window, or hides it when it already has focus.
pub fn toggle(app: &AppHandle, anchor: Option<Rect>) {
    let Some(window) = main_window(app) else {
        return;
    };
    let visible = window.is_visible().unwrap_or(false);
    let in_front = visible && window.is_focused().unwrap_or(false);
    if app.state::<Popover>().is_menu_bar_only() {
        if visible {
            hide(app);
        } else if !app.state::<Popover>().just_hidden_by_blur() {
            show(app, anchor);
        }
    } else if in_front {
        hide(app);
    } else {
        show(app, anchor);
    }
}

/// The tray icon: toggles the popover in Menu bar only mode, opens or focuses the normal window.
pub fn on_tray_click(app: &AppHandle, anchor: Rect) {
    if app.state::<Popover>().is_menu_bar_only() {
        toggle(app, Some(anchor));
    } else {
        show(app, None);
    }
}

/// Wired to the main window's focus events.
pub fn on_focus_changed(app: &AppHandle, focused: bool) {
    let popover = app.state::<Popover>();
    if focused || !popover.is_menu_bar_only() || popover.is_held_open() {
        return;
    }
    popover.mark_hidden_by_blur();
    hide(app);
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: PixelRect = PixelRect {
        x: 0.0,
        y: 0.0,
        width: 3024.0,
        height: 1890.0,
    };
    const WINDOW: (f64, f64) = (840.0, 1120.0);

    fn icon_at(x: f64) -> PixelRect {
        PixelRect {
            x,
            y: 0.0,
            width: 44.0,
            height: 48.0,
        }
    }

    #[test]
    fn centers_the_window_under_the_icon() {
        assert_eq!(
            origin_under(icon_at(1500.0), WINDOW, SCREEN, 8.0),
            (1102, 56)
        );
    }

    #[test]
    fn keeps_the_window_on_screen_near_the_right_edge() {
        assert_eq!(
            origin_under(icon_at(2980.0), WINDOW, SCREEN, 8.0),
            (2184, 56)
        );
    }

    #[test]
    fn keeps_the_window_on_screen_near_the_left_edge() {
        assert_eq!(origin_under(icon_at(10.0), WINDOW, SCREEN, 8.0), (0, 56));
    }

    #[test]
    fn clamps_to_a_second_display_to_the_left() {
        let left_screen = PixelRect {
            x: -1920.0,
            y: 0.0,
            width: 1920.0,
            height: 1080.0,
        };
        let icon = PixelRect {
            x: -30.0,
            ..icon_at(0.0)
        };
        assert_eq!(
            origin_under(icon, (420.0, 560.0), left_screen, 4.0),
            (-420, 52)
        );
    }

    #[test]
    fn paints_ink_in_dark_and_porcelain_in_light() {
        assert_eq!(background_for(Theme::Dark), Color(0x11, 0x11, 0x13, 0xff));
        assert_eq!(background_for(Theme::Light), Color(0xfa, 0xfa, 0xfa, 0xff));
    }

    #[test]
    fn hold_open_suspends_hide_on_blur_until_dropped() {
        let popover = Popover::default();
        {
            let _first = popover.hold_open();
            let _second = popover.hold_open();
            assert!(popover.is_held_open());
        }
        assert!(!popover.is_held_open());
    }

    #[test]
    fn a_recent_blur_hide_blocks_the_reopen() {
        let popover = Popover::default();
        assert!(!popover.just_hidden_by_blur());
        popover.mark_hidden_by_blur();
        assert!(popover.just_hidden_by_blur());
    }
}
