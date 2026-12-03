use std::collections::HashMap;
use std::ptr::{NonNull, null_mut};
use std::sync::Mutex;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use block2::RcBlock;
use objc2::{AnyThread, MainThreadMarker};
use objc2_app_kit::{
    NSApplicationActivationPolicy, NSBitmapImageFileType, NSBitmapImageRep, NSCompositingOperation,
    NSDeviceRGBColorSpace, NSGraphicsContext, NSImage, NSRunningApplication, NSWorkspace,
    NSWorkspaceDidActivateApplicationNotification, NSWorkspaceDidHideApplicationNotification,
    NSWorkspaceDidLaunchApplicationNotification, NSWorkspaceDidTerminateApplicationNotification,
    NSWorkspaceDidUnhideApplicationNotification,
};
use objc2_foundation::{NSDictionary, NSNotification, NSPoint, NSRect, NSSize};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

pub const APPS_CHANGED: &str = "apps-changed";

const FINDER_BUNDLE_ID: &str = "com.apple.finder";
/// 32 pt rendered at 2x for Retina.
const ICON_PIXELS: isize = 64;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RunningApp {
    pub pid: i32,
    pub name: String,
    pub bundle_id: Option<String>,
    /// PNG data URL.
    pub icon: Option<String>,
    pub active: bool,
    pub hidden: bool,
}

#[derive(Debug, thiserror::Error)]
pub enum AppsError {
    #[error("Apps can only be listed on the main thread")]
    NotMainThread,
}

impl Serialize for AppsError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

/// Icons keyed by bundle id. `None` records an App whose icon could not be rendered.
#[derive(Default)]
pub struct IconCache(Mutex<HashMap<String, Option<String>>>);

fn is_listed(regular: bool, bundle_id: Option<&str>, pid: i32, own_pid: i32) -> bool {
    regular && pid != own_pid && bundle_id != Some(FINDER_BUNDLE_ID)
}

fn sort_by_name(apps: &mut [RunningApp]) {
    apps.sort_by_cached_key(|app| (app.name.to_lowercase(), app.pid));
}

// Sync Tauri commands run on the main thread, which AppKit drawing needs.
#[tauri::command]
pub fn list_apps(cache: State<'_, IconCache>) -> Result<Vec<RunningApp>, AppsError> {
    MainThreadMarker::new().ok_or(AppsError::NotMainThread)?;
    let own_pid = std::process::id() as i32;
    let running = NSWorkspace::sharedWorkspace().runningApplications();

    let mut apps: Vec<RunningApp> = running
        .iter()
        .filter_map(|app| {
            let pid = app.processIdentifier();
            let bundle_id = app.bundleIdentifier().map(|id| id.to_string());
            let regular = app.activationPolicy() == NSApplicationActivationPolicy::Regular;
            if !is_listed(regular, bundle_id.as_deref(), pid, own_pid) || app.isTerminated() {
                return None;
            }
            let name = app
                .localizedName()
                .map(|name| name.to_string())
                .or_else(|| bundle_id.clone())
                .unwrap_or_else(|| format!("PID {pid}"));
            Some(RunningApp {
                pid,
                name,
                icon: cached_icon(&cache, &app, bundle_id.as_deref()),
                bundle_id,
                active: app.isActive(),
                hidden: app.isHidden(),
            })
        })
        .collect();

    sort_by_name(&mut apps);
    Ok(apps)
}

fn cached_icon(
    cache: &IconCache,
    app: &NSRunningApplication,
    bundle_id: Option<&str>,
) -> Option<String> {
    let Some(bundle_id) = bundle_id else {
        return app.icon().and_then(|icon| icon_data_url(&icon));
    };
    let mut icons = cache
        .0
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    icons
        .entry(bundle_id.to_owned())
        .or_insert_with(|| app.icon().and_then(|icon| icon_data_url(&icon)))
        .clone()
}

fn icon_data_url(icon: &NSImage) -> Option<String> {
    let png = render_png(icon)?;
    Some(format!("data:image/png;base64,{}", STANDARD.encode(png)))
}

fn render_png(icon: &NSImage) -> Option<Vec<u8>> {
    // SAFETY: null planes ask AppKit to allocate the buffer; 0 for bytes per row and bits per
    // pixel lets it compute both from the other arguments.
    let rep = unsafe {
        NSBitmapImageRep::initWithBitmapDataPlanes_pixelsWide_pixelsHigh_bitsPerSample_samplesPerPixel_hasAlpha_isPlanar_colorSpaceName_bytesPerRow_bitsPerPixel(
            NSBitmapImageRep::alloc(),
            null_mut(),
            ICON_PIXELS,
            ICON_PIXELS,
            8,
            4,
            true,
            false,
            NSDeviceRGBColorSpace,
            0,
            0,
        )
    }?;
    let side = ICON_PIXELS as f64;
    rep.setSize(NSSize::new(side, side));
    let context = NSGraphicsContext::graphicsContextWithBitmapImageRep(&rep)?;

    NSGraphicsContext::saveGraphicsState_class();
    NSGraphicsContext::setCurrentContext(Some(&context));
    icon.drawInRect_fromRect_operation_fraction(
        NSRect::new(NSPoint::new(0.0, 0.0), NSSize::new(side, side)),
        NSRect::ZERO,
        NSCompositingOperation::SourceOver,
        1.0,
    );
    context.flushGraphics();
    NSGraphicsContext::restoreGraphicsState_class();

    // SAFETY: an empty properties dictionary is valid for every file type.
    let png = unsafe {
        rep.representationUsingType_properties(NSBitmapImageFileType::PNG, &NSDictionary::new())
    }?;
    Some(png.to_vec())
}

/// Emits `apps-changed` whenever an App launches, terminates, activates, hides or unhides.
pub fn observe_workspace(app: AppHandle) {
    let center = NSWorkspace::sharedWorkspace().notificationCenter();
    let block = RcBlock::new(move |_: NonNull<NSNotification>| {
        // A failed emit only means no window is listening yet.
        let _ = app.emit(APPS_CHANGED, ());
    });
    // SAFETY: the statics are AppKit's notification names, valid for the life of the process.
    let names = unsafe {
        [
            NSWorkspaceDidLaunchApplicationNotification,
            NSWorkspaceDidTerminateApplicationNotification,
            NSWorkspaceDidActivateApplicationNotification,
            NSWorkspaceDidHideApplicationNotification,
            NSWorkspaceDidUnhideApplicationNotification,
        ]
    };
    for name in names {
        // SAFETY: no sender filter, and a nil queue runs the block on the posting thread; the
        // block only calls `emit`, which is thread safe. The center keeps the observer alive
        // until it is removed, and Reaper observes for its whole lifetime, so the returned
        // token is dropped.
        let _token = unsafe {
            center.addObserverForName_object_queue_usingBlock(Some(name), None, None, &block)
        };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const OWN: i32 = 500;

    #[test]
    fn lists_regular_apps() {
        assert!(is_listed(true, Some("com.apple.Safari"), 42, OWN));
        assert!(is_listed(true, None, 42, OWN));
    }

    #[test]
    fn skips_non_regular_apps() {
        assert!(!is_listed(false, Some("com.apple.dock"), 42, OWN));
    }

    #[test]
    fn skips_finder() {
        assert!(!is_listed(true, Some(FINDER_BUNDLE_ID), 42, OWN));
    }

    #[test]
    fn skips_reaper_itself() {
        assert!(!is_listed(true, Some("dev.onlyakr.reaper"), OWN, OWN));
    }

    fn app(pid: i32, name: &str) -> RunningApp {
        RunningApp {
            pid,
            name: name.into(),
            bundle_id: None,
            icon: None,
            active: false,
            hidden: false,
        }
    }

    #[test]
    fn sorts_by_name_ignoring_case() {
        let mut apps = vec![
            app(1, "safari"),
            app(2, "Arc"),
            app(3, "Notes"),
            app(4, "arc"),
        ];
        sort_by_name(&mut apps);
        let pids: Vec<i32> = apps.iter().map(|a| a.pid).collect();
        assert_eq!(pids, vec![2, 4, 3, 1]);
    }

    #[test]
    fn serializes_camel_case() {
        let json = serde_json::to_value(app(7, "Notes")).unwrap();
        assert!(json.get("bundleId").is_some());
    }
}
