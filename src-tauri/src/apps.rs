use std::collections::HashMap;
use std::ptr::{NonNull, null_mut};
use std::sync::{Mutex, mpsc};
use std::thread;
use std::time::Duration;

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
use objc2_foundation::{NSDictionary, NSNotification, NSPoint, NSRect, NSSize, NSString};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::demo::{Demo, DemoMode};
use crate::outcome::EndOutcome;

pub const APPS_CHANGED: &str = "apps-changed";

const GRACE_PERIOD: Duration = Duration::from_secs(3);
const POLL_INTERVAL: Duration = Duration::from_millis(100);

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
pub fn list_apps(
    cache: State<'_, IconCache>,
    demo: State<'_, DemoMode>,
) -> Result<Vec<RunningApp>, AppsError> {
    MainThreadMarker::new().ok_or(AppsError::NotMainThread)?;
    if let Some(demo) = demo.demo() {
        return Ok(demo_apps(&cache, demo));
    }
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

/// Sample Apps get the real icon when this Mac has that App, otherwise a monogram in the UI.
fn demo_apps(cache: &IconCache, demo: &Demo) -> Vec<RunningApp> {
    demo.apps()
        .into_iter()
        .map(|sample| {
            let mut app = sample.app;
            let key = app.bundle_id.clone().unwrap_or_else(|| app.name.clone());
            let mut icons = cache
                .0
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            app.icon = icons
                .entry(key)
                .or_insert_with(|| file_icon(sample.path))
                .clone();
            app
        })
        .collect()
}

fn file_icon(path: &str) -> Option<String> {
    // iconForFile gives a generic icon for a missing path, so only real bundles are drawn.
    if !std::path::Path::new(path).exists() {
        return None;
    }
    let icon = NSWorkspace::sharedWorkspace().iconForFile(&NSString::from_str(path));
    icon_data_url(&icon)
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

/// What happened when Reaper asked AppKit to Quit or Force Quit a PID.
#[derive(Debug, Clone, PartialEq, Eq)]
enum QuitRequest {
    /// The PID is not a listed App, so Reaper sent nothing.
    NotListed,
    Sent {
        name: String,
    },
    Rejected {
        name: String,
    },
}

/// Quits (or with `force`, Force Quits) the App with this PID, then waits up to the Grace Period
/// for it to end. In demo mode it only pretends.
#[tauri::command]
pub async fn quit_app(app: AppHandle, pid: i32, force: bool) -> EndOutcome {
    // The wait sleeps, so it runs on a blocking thread, never on the main thread.
    tauri::async_runtime::spawn_blocking(move || {
        app.state::<DemoMode>()
            .end_or(u32::try_from(pid).unwrap_or(u32::MAX), || {
                quit_and_wait(&app, pid, force)
            })
    })
    .await
    .unwrap_or_else(|error| EndOutcome::Failed {
        reason: error.to_string(),
    })
}

/// Blocks on the main thread's answer and the Grace Period, so call it off the main thread.
fn quit_and_wait(app: &AppHandle, pid: i32, force: bool) -> EndOutcome {
    let (sender, receiver) = mpsc::channel();
    let sent = app.run_on_main_thread(move || {
        let _ = sender.send(request_quit(pid, force, std::process::id() as i32));
    });
    if let Err(error) = sent {
        return EndOutcome::Failed {
            reason: error.to_string(),
        };
    }
    let Ok(request) = receiver.recv() else {
        return EndOutcome::Failed {
            reason: "the quit request was dropped".into(),
        };
    };
    let ended = match &request {
        QuitRequest::Sent { .. } => wait_for_end(|| pid_running(pid), GRACE_PERIOD),
        _ => false,
    };
    quit_outcome(&request, force, ended)
}

// AppKit documents NSRunningApplication as thread safe; the command still calls this on the main
// thread so the lookup sees the same App list as `list_apps`.
fn request_quit(pid: i32, force: bool, own_pid: i32) -> QuitRequest {
    let Some(app) = NSRunningApplication::runningApplicationWithProcessIdentifier(pid) else {
        return QuitRequest::NotListed;
    };
    let bundle_id = app.bundleIdentifier().map(|id| id.to_string());
    let regular = app.activationPolicy() == NSApplicationActivationPolicy::Regular;
    if !is_listed(regular, bundle_id.as_deref(), pid, own_pid) || app.isTerminated() {
        return QuitRequest::NotListed;
    }
    let name = app
        .localizedName()
        .map(|name| name.to_string())
        .or(bundle_id)
        .unwrap_or_else(|| format!("PID {pid}"));
    let accepted = if force {
        app.forceTerminate()
    } else {
        app.terminate()
    };
    if accepted {
        QuitRequest::Sent { name }
    } else {
        QuitRequest::Rejected { name }
    }
}

fn pid_running(pid: i32) -> bool {
    // SAFETY: signal 0 only checks that the PID exists; nothing is delivered.
    let result = unsafe { libc::kill(pid, 0) };
    result == 0 || std::io::Error::last_os_error().raw_os_error() != Some(libc::ESRCH)
}

/// Polls every `POLL_INTERVAL` until `running` reports false or `grace` passes. True if it ended.
fn wait_for_end(mut running: impl FnMut() -> bool, grace: Duration) -> bool {
    let polls = grace.as_millis() / POLL_INTERVAL.as_millis();
    for _ in 0..polls {
        if !running() {
            return true;
        }
        thread::sleep(POLL_INTERVAL);
    }
    !running()
}

fn quit_outcome(request: &QuitRequest, force: bool, ended: bool) -> EndOutcome {
    match request {
        QuitRequest::NotListed => EndOutcome::Refused {
            reason: "it is not a running App".into(),
        },
        QuitRequest::Rejected { name } => EndOutcome::Failed {
            reason: format!("macOS did not accept the request to end {name}"),
        },
        QuitRequest::Sent { .. } if ended => EndOutcome::Ended,
        QuitRequest::Sent { name } if force => EndOutcome::Failed {
            reason: format!("{name} is still running after Force Quit"),
        },
        QuitRequest::Sent { name } => EndOutcome::Refused {
            reason: format!("{name} is still open. It may be asking to save."),
        },
    }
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

    fn sent() -> QuitRequest {
        QuitRequest::Sent {
            name: "Chess".into(),
        }
    }

    #[test]
    fn quit_that_ends_is_ended() {
        assert_eq!(quit_outcome(&sent(), false, true), EndOutcome::Ended);
        assert_eq!(quit_outcome(&sent(), true, true), EndOutcome::Ended);
    }

    #[test]
    fn quit_still_open_is_refused() {
        assert_eq!(
            quit_outcome(&sent(), false, false),
            EndOutcome::Refused {
                reason: "Chess is still open. It may be asking to save.".into()
            }
        );
    }

    #[test]
    fn force_quit_still_running_failed() {
        assert!(matches!(
            quit_outcome(&sent(), true, false),
            EndOutcome::Failed { .. }
        ));
    }

    #[test]
    fn refuses_pid_that_is_not_an_app() {
        assert!(matches!(
            quit_outcome(&QuitRequest::NotListed, true, true),
            EndOutcome::Refused { .. }
        ));
    }

    #[test]
    fn rejected_request_failed() {
        let rejected = QuitRequest::Rejected {
            name: "Chess".into(),
        };
        assert!(matches!(
            quit_outcome(&rejected, false, true),
            EndOutcome::Failed { .. }
        ));
    }

    #[test]
    fn refuses_reaper_and_non_apps_before_sending() {
        let own = std::process::id() as i32;
        assert_eq!(request_quit(own, true, own), QuitRequest::NotListed);
        assert_eq!(request_quit(1, true, own), QuitRequest::NotListed);
        assert_eq!(request_quit(0, true, own), QuitRequest::NotListed);
        assert_eq!(request_quit(-1, true, own), QuitRequest::NotListed);
    }

    #[test]
    fn wait_stops_once_ended() {
        let mut polls = 0;
        let ended = wait_for_end(
            || {
                polls += 1;
                polls < 3
            },
            GRACE_PERIOD,
        );
        assert!(ended);
        assert_eq!(polls, 3);
    }

    #[test]
    fn wait_gives_up_after_grace_period() {
        assert!(!wait_for_end(|| true, Duration::from_millis(200)));
    }

    fn pgrep(name: &str) -> String {
        let out = std::process::Command::new("pgrep")
            .args(["-x", name])
            .output()
            .unwrap();
        String::from_utf8_lossy(&out.stdout).trim().to_owned()
    }

    /// Launches its own Chess, ends it, and checks the outcome. Skips if Chess is already running
    /// so it never ends an App the user opened.
    fn quit_own_chess(force: bool) {
        if !pgrep("Chess").is_empty() {
            eprintln!("Chess is already running; skipping");
            return;
        }
        std::process::Command::new("open")
            .args(["-n", "-g", "-a", "Chess"])
            .status()
            .unwrap();
        let mut pid = String::new();
        for _ in 0..50 {
            pid = pgrep("Chess");
            if !pid.is_empty() {
                break;
            }
            thread::sleep(POLL_INTERVAL);
        }
        let pid: i32 = pid.parse().unwrap();
        // Give AppKit time to register the App and finish launching before asking it to Quit.
        thread::sleep(Duration::from_secs(2));
        let request = request_quit(pid, force, std::process::id() as i32);
        assert!(matches!(request, QuitRequest::Sent { .. }), "{request:?}");
        let ended = wait_for_end(|| pid_running(pid), GRACE_PERIOD);
        assert_eq!(quit_outcome(&request, force, ended), EndOutcome::Ended);
    }

    // Run with `cargo test -- --ignored --test-threads=1`.
    #[test]
    #[ignore = "launches and Quits Chess"]
    fn quits_an_app_it_launched() {
        quit_own_chess(false);
    }

    #[test]
    #[ignore = "launches and Force Quits Chess"]
    fn force_quits_an_app_it_launched() {
        quit_own_chess(true);
    }

    #[test]
    fn serializes_camel_case() {
        let json = serde_json::to_value(app(7, "Notes")).unwrap();
        assert!(json.get("bundleId").is_some());
    }
}
