use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager, PhysicalPosition, Rect, WebviewWindow};

pub const MAIN_WINDOW: &str = "main";
pub const TRAY_ID: &str = "reaper";

/// Gap between the menu bar and the top of the window, in points.
const GAP_BELOW_ICON: f64 = 4.0;
/// Clicking the tray icon while the window is open blurs it first, then delivers the click.
/// A hide this recent means the click was the one that closed it, so it must not reopen.
const REOPEN_DEBOUNCE: Duration = Duration::from_millis(300);

/// Window state for menu bar mode: hides on blur, except while an admin dialog is open.
#[derive(Default)]
pub struct Popover {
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

/// Shows the window under the tray icon (or at `anchor` when the click gave one) and focuses it.
pub fn show(app: &AppHandle, anchor: Option<Rect>) {
    let Some(window) = main_window(app) else {
        return;
    };
    if let Some(icon) = anchor.or_else(|| tray_rect(app))
        && let Err(error) = place_under(&window, icon)
    {
        eprintln!("reaper: could not place the window under the tray icon: {error}");
    }
    if let Err(error) = window.show().and_then(|()| window.set_focus()) {
        eprintln!("reaper: could not show the window: {error}");
    }
}

pub fn hide(app: &AppHandle) {
    if let Some(window) = main_window(app)
        && let Err(error) = window.hide()
    {
        eprintln!("reaper: could not hide the window: {error}");
    }
}

/// Esc with nothing left to clear closes the popover.
#[tauri::command]
pub fn hide_window(app: AppHandle) {
    hide(&app);
}

/// Opens the window if it is closed, closes it if it is open.
pub fn toggle(app: &AppHandle, anchor: Option<Rect>) {
    let Some(window) = main_window(app) else {
        return;
    };
    if window.is_visible().unwrap_or(false) {
        hide(app);
    } else if !app.state::<Popover>().just_hidden_by_blur() {
        show(app, anchor);
    }
}

/// Wired to the main window's focus events.
pub fn on_focus_changed(app: &AppHandle, focused: bool) {
    let popover = app.state::<Popover>();
    if focused || popover.is_held_open() {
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
