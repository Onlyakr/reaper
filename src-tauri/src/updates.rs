use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::settings::{self, SettingsStore};

/// At most one automatic check a day; Check for Updates… is always allowed.
pub const CHECK_INTERVAL: Duration = Duration::from_secs(24 * 60 * 60);
/// Reaper often runs for days from the menu bar, so it wakes up to see if a day has passed.
const WAKE_EVERY: Duration = Duration::from_secs(60 * 60);
/// The first automatic check waits until launch has settled.
const FIRST_CHECK_AFTER: Duration = Duration::from_secs(10);
const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

/// Fired when an automatic check finds an Update; the payload is an `UpdateCheck::Available`.
pub const UPDATE_AVAILABLE: &str = "update-available";
/// Fired when "Check for Updates…" is chosen in the tray or app menu; the UI runs the check
/// so its outcome toasts the same way as from Commands.
pub const CHECK_FOR_UPDATES: &str = "check-for-updates";

/// What a check found. Mirrored in src/lib/commands.ts.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum UpdateCheck {
    UpToDate,
    #[serde(rename_all = "camelCase")]
    Available {
        version: String,
        current_version: String,
    },
}

#[derive(Debug, thiserror::Error)]
pub enum UpdateError {
    #[error("could not check for updates: {0}")]
    Check(tauri_plugin_updater::Error),
    #[error("could not install the update: {0}")]
    Install(tauri_plugin_updater::Error),
    #[error("Reaper {0} is no longer the update on offer. Check for updates again")]
    NotOffered(String),
    #[error(
        "macOS is running Reaper from a temporary copy (App Translocation). \
         Move Reaper to /Applications, open it from there, then install the update"
    )]
    Translocated,
}

impl Serialize for UpdateError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

/// The last Update a check found, kept so Install installs exactly what the prompt showed.
#[derive(Default)]
pub struct PendingUpdate(Mutex<Option<Update>>);

impl PendingUpdate {
    fn remember(&self, found: Option<Update>) -> UpdateCheck {
        let check = match &found {
            None => UpdateCheck::UpToDate,
            Some(update) => UpdateCheck::Available {
                version: update.version.clone(),
                current_version: update.current_version.clone(),
            },
        };
        if let Ok(mut pending) = self.0.lock() {
            *pending = found;
        }
        check
    }

    fn take(&self, version: &str) -> Option<Update> {
        let pending = self.0.lock().ok()?;
        pending
            .as_ref()
            .filter(|update| update.version == version)
            .cloned()
    }
}

/// Pure: whether the automatic check should run now. A clock set back counts as due, so a
/// wrong date cannot stop checks for a long time.
pub fn automatic_check_due(enabled: bool, last_check_secs: Option<u64>, now_secs: u64) -> bool {
    if !enabled {
        return false;
    }
    match last_check_secs {
        None => true,
        Some(last) => now_secs < last || now_secs - last >= CHECK_INTERVAL.as_secs(),
    }
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_secs())
        .unwrap_or(0)
}

/// Fetches the update feed (`plugins.updater.endpoints`, ADR 0005). Only Reaper's version
/// leaves the Mac, in the updater's User-Agent; no user data is sent.
async fn fetch(app: &AppHandle) -> Result<Option<Update>, UpdateError> {
    app.updater_builder()
        .timeout(REQUEST_TIMEOUT)
        .build()
        .map_err(UpdateError::Check)?
        .check()
        .await
        .map_err(UpdateError::Check)
}

fn record_check(app: &AppHandle) {
    if let Err(error) = app.state::<SettingsStore>().record_update_check(now_secs()) {
        eprintln!("reaper: could not save the update check time: {error}");
    }
}

/// Check for Updates…, from Commands or the menus. Works even with automatic checks off.
#[tauri::command]
pub async fn check_for_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
) -> Result<UpdateCheck, UpdateError> {
    let found = fetch(&app).await?;
    record_check(&app);
    Ok(pending.remember(found))
}

/// Downloads, verifies the signature against the public key built into Reaper, replaces the
/// App bundle, then restarts. `version` must match the Update last offered.
#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    pending: State<'_, PendingUpdate>,
    version: String,
) -> Result<(), UpdateError> {
    if std::env::current_exe().is_ok_and(|exe| settings::is_translocated(&exe)) {
        return Err(UpdateError::Translocated);
    }
    let update = pending
        .take(&version)
        .ok_or(UpdateError::NotOffered(version))?;
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(UpdateError::Install)?;
    app.restart()
}

/// Runs the automatic check once a day while Reaper runs, if the setting is on. A failure is
/// only logged: an offline Mac should not get a toast every day.
pub fn start_automatic_checks(app: &AppHandle) {
    let app = app.clone();
    let spawned = std::thread::Builder::new()
        .name("reaper-update-check".into())
        .spawn(move || {
            std::thread::sleep(FIRST_CHECK_AFTER);
            loop {
                tauri::async_runtime::block_on(check_if_due(&app));
                std::thread::sleep(WAKE_EVERY);
            }
        });
    if let Err(error) = spawned {
        eprintln!("reaper: could not start automatic update checks: {error}");
    }
}

async fn check_if_due(app: &AppHandle) {
    let saved = app.state::<SettingsStore>().get();
    if !automatic_check_due(saved.check_for_updates, saved.last_update_check, now_secs()) {
        return;
    }
    record_check(app);
    match fetch(app).await {
        Ok(found) => {
            let check = app.state::<PendingUpdate>().remember(found);
            if matches!(check, UpdateCheck::Available { .. })
                && let Err(error) = app.emit(UPDATE_AVAILABLE, &check)
            {
                eprintln!("reaper: could not announce the update: {error}");
            }
        }
        Err(error) => eprintln!("reaper: {error}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DAY: u64 = 24 * 60 * 60;
    const NOW: u64 = 1_800_000_000;

    #[test]
    fn never_checks_when_turned_off() {
        assert!(!automatic_check_due(false, None, NOW));
        assert!(!automatic_check_due(false, Some(NOW - 10 * DAY), NOW));
    }

    #[test]
    fn checks_the_first_time() {
        assert!(automatic_check_due(true, None, NOW));
    }

    #[test]
    fn checks_at_most_once_a_day() {
        assert!(!automatic_check_due(true, Some(NOW), NOW));
        assert!(!automatic_check_due(true, Some(NOW - DAY + 1), NOW));
        assert!(automatic_check_due(true, Some(NOW - DAY), NOW));
        assert!(automatic_check_due(true, Some(NOW - 3 * DAY), NOW));
    }

    #[test]
    fn a_clock_set_back_does_not_block_checks() {
        assert!(automatic_check_due(true, Some(NOW + DAY), NOW));
    }

    #[test]
    fn serializes_the_check_for_the_ui() {
        let available = UpdateCheck::Available {
            version: "0.3.0".into(),
            current_version: "0.2.0".into(),
        };
        assert_eq!(
            serde_json::to_value(&available).unwrap(),
            serde_json::json!({"kind": "available", "version": "0.3.0", "currentVersion": "0.2.0"})
        );
        assert_eq!(
            serde_json::to_value(UpdateCheck::UpToDate).unwrap(),
            serde_json::json!({"kind": "upToDate"})
        );
    }
}
