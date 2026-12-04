use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_autostart::ManagerExt;

use crate::popover;
use crate::shortcut::{self, ShortcutStatus};

pub const GRACE_PERIOD_SECS: std::ops::RangeInclusive<u8> = 1..=10;
const DEFAULT_GRACE_PERIOD_SECS: u8 = crate::killer::GRACE_PERIOD.as_secs() as u8;
const FILE_NAME: &str = "settings.json";

/// What Reaper keeps in `settings.json`. Launch at login is not here: the LaunchAgent plist
/// is the truth for it, so the toggle cannot disagree with the system.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub shortcut: String,
    pub grace_period_secs: u8,
    /// No Dock icon; the window opens as a popover under the tray icon (ADR 0003).
    pub menu_bar_only: bool,
    /// The first-run Welcome was finished, so it does not show again on launch.
    pub welcome_done: bool,
    /// Short UI sounds; off by default (DESIGN.md Sound).
    pub sound_effects: bool,
    pub text_size: TextSize,
    /// Checks GitHub for an Update once a day; on by default (ADR 0005).
    pub check_for_updates: bool,
    /// When the last update check ran, in seconds since 1970. Not shown in Settings.
    pub last_update_check: Option<u64>,
}

/// Body text 14 px (Default) or 16 px (Large); every type size scales with it (DESIGN.md).
/// A value Reaper does not know reads as Default.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum TextSize {
    #[default]
    Default,
    Large,
    #[serde(other)]
    Unknown,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            shortcut: shortcut::DEFAULT_SHORTCUT.to_owned(),
            grace_period_secs: DEFAULT_GRACE_PERIOD_SECS,
            menu_bar_only: false,
            welcome_done: false,
            sound_effects: false,
            text_size: TextSize::Default,
            check_for_updates: true,
            last_update_check: None,
        }
    }
}

impl Settings {
    /// Reads settings from JSON. A file Reaper cannot use falls back field by field to the
    /// defaults, so one bad value does not reset the rest.
    pub fn from_json(text: &str) -> Self {
        let mut settings = read_known_fields(text);
        if shortcut::parse(&settings.shortcut).is_err() {
            settings.shortcut = shortcut::DEFAULT_SHORTCUT.to_owned();
        }
        if !GRACE_PERIOD_SECS.contains(&settings.grace_period_secs) {
            settings.grace_period_secs = DEFAULT_GRACE_PERIOD_SECS;
        }
        if settings.text_size == TextSize::Unknown {
            settings.text_size = TextSize::Default;
        }
        settings
    }

    pub fn grace_period(&self) -> Duration {
        Duration::from_secs(u64::from(self.grace_period_secs))
    }
}

/// Serde rejects the whole file when one field has the wrong type (`"gracePeriodSecs": 300`
/// overflows a u8), so each saved field is laid over the defaults on its own and kept only if
/// the result still reads as Settings.
fn read_known_fields(text: &str) -> Settings {
    let Ok(Value::Object(saved)) = serde_json::from_str::<Value>(text) else {
        return Settings::default();
    };
    let Ok(Value::Object(mut merged)) = serde_json::to_value(Settings::default()) else {
        return Settings::default();
    };
    for (key, value) in saved {
        let Some(default) = merged.get(&key).cloned() else {
            continue;
        };
        merged.insert(key.clone(), value);
        if serde_json::from_value::<Settings>(Value::Object(merged.clone())).is_err() {
            merged.insert(key, default);
        }
    }
    serde_json::from_value(Value::Object(merged)).unwrap_or_default()
}

#[derive(Debug, thiserror::Error)]
pub enum SettingsError {
    #[error("the Grace Period must be 1 to 10 seconds, not {0}")]
    GracePeriodOutOfRange(u8),
    #[error("the text size must be Default or Large")]
    UnknownTextSize,
    #[error(transparent)]
    Shortcut(#[from] shortcut::ShortcutError),
    #[error("could not save settings: {0}")]
    Save(#[from] io::Error),
    #[error("could not change launch at login: {0}")]
    LaunchAtLogin(String),
    #[error(
        "macOS is running Reaper from a temporary copy (App Translocation). \
         Move Reaper to /Applications, open it from there, then turn on launch at login"
    )]
    Translocated,
}

impl Serialize for SettingsError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}

/// The settings in memory and the file they are saved to.
pub struct SettingsStore {
    path: PathBuf,
    current: Mutex<Settings>,
}

impl SettingsStore {
    pub fn load(path: PathBuf) -> Self {
        let current = match fs::read_to_string(&path) {
            Ok(text) => Settings::from_json(&text),
            Err(error) if error.kind() == io::ErrorKind::NotFound => Settings::default(),
            Err(error) => {
                eprintln!("reaper: could not read {}: {error}", path.display());
                Settings::default()
            }
        };
        Self {
            path,
            current: Mutex::new(current),
        }
    }

    /// A poisoned lock still holds the last saved settings, which beat the defaults.
    fn lock(&self) -> MutexGuard<'_, Settings> {
        self.current.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn get(&self) -> Settings {
        self.lock().clone()
    }

    /// Holds the lock through the save: the update check thread and the UI's commands write
    /// at the same time, and each must start from the other's result, not a stale copy.
    fn update(&self, change: impl FnOnce(&mut Settings)) -> Result<(), SettingsError> {
        let mut current = self.lock();
        let mut next = current.clone();
        change(&mut next);
        save(&self.path, &next)?;
        *current = next;
        Ok(())
    }

    pub fn record_update_check(&self, at_secs: u64) -> Result<(), SettingsError> {
        self.update(|settings| settings.last_update_check = Some(at_secs))
    }
}

/// Writes to a temporary file, then renames it, so a crash mid-write cannot leave half a file.
fn save(path: &Path, settings: &Settings) -> io::Result<()> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    let text = serde_json::to_string_pretty(settings).map_err(io::Error::other)?;
    let partial = path.with_extension("json.partial");
    fs::write(&partial, text)?;
    fs::rename(&partial, path)
}

pub fn store_path(app: &AppHandle) -> tauri::Result<PathBuf> {
    Ok(app.path().app_config_dir()?.join(FILE_NAME))
}

/// What the Settings view shows.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsView {
    pub launch_at_login: bool,
    pub shortcut: ShortcutStatus,
    pub grace_period_secs: u8,
    pub menu_bar_only: bool,
    pub welcome_done: bool,
    pub sound_effects: bool,
    pub text_size: TextSize,
    pub check_for_updates: bool,
}

fn view(app: &AppHandle, store: &SettingsStore) -> SettingsView {
    let launch_at_login = app.autolaunch().is_enabled().unwrap_or_else(|error| {
        eprintln!("reaper: could not read launch at login: {error}");
        false
    });
    let saved = store.get();
    SettingsView {
        launch_at_login,
        shortcut: shortcut::shortcut_status(app.state()),
        grace_period_secs: saved.grace_period_secs,
        menu_bar_only: saved.menu_bar_only,
        welcome_done: saved.welcome_done,
        sound_effects: saved.sound_effects,
        text_size: saved.text_size,
        check_for_updates: saved.check_for_updates,
    }
}

#[tauri::command]
pub fn get_settings(app: AppHandle, store: State<'_, SettingsStore>) -> SettingsView {
    view(&app, &store)
}

#[tauri::command]
pub fn set_launch_at_login(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    enabled: bool,
) -> Result<SettingsView, SettingsError> {
    // A login item pointing into the randomized translocation folder breaks after a restart.
    if enabled && std::env::current_exe().is_ok_and(|exe| is_translocated(&exe)) {
        return Err(SettingsError::Translocated);
    }
    let autolaunch = app.autolaunch();
    let result = if enabled {
        autolaunch.enable()
    } else {
        autolaunch.disable()
    };
    result.map_err(|error| SettingsError::LaunchAtLogin(error.to_string()))?;
    Ok(view(&app, &store))
}

/// Gatekeeper runs a quarantined App moved nowhere from a read-only copy under
/// `.../AppTranslocation/<uuid>/d/`.
pub(crate) fn is_translocated(exe: &Path) -> bool {
    exe.components()
        .any(|part| part.as_os_str() == "AppTranslocation")
}

#[tauri::command]
pub fn set_shortcut(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    shortcut: String,
) -> Result<SettingsView, SettingsError> {
    let status = shortcut::change(&app, &shortcut)?;
    store.update(|settings| settings.shortcut = status.shortcut)?;
    Ok(view(&app, &store))
}

#[tauri::command]
pub fn set_grace_period(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    secs: u8,
) -> Result<SettingsView, SettingsError> {
    if !GRACE_PERIOD_SECS.contains(&secs) {
        return Err(SettingsError::GracePeriodOutOfRange(secs));
    }
    store.update(|settings| settings.grace_period_secs = secs)?;
    Ok(view(&app, &store))
}

/// Saves the mode, then switches the window at once; no restart needed. The window stays
/// open and focused, since the change is made from Settings.
#[tauri::command]
pub fn set_menu_bar_only(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    enabled: bool,
) -> Result<SettingsView, SettingsError> {
    store.update(|settings| settings.menu_bar_only = enabled)?;
    popover::apply_mode(&app, enabled);
    popover::show(&app, None);
    Ok(view(&app, &store))
}

#[tauri::command]
pub fn set_welcome_done(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    done: bool,
) -> Result<SettingsView, SettingsError> {
    store.update(|settings| settings.welcome_done = done)?;
    Ok(view(&app, &store))
}

#[tauri::command]
pub fn set_sound_effects(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    enabled: bool,
) -> Result<SettingsView, SettingsError> {
    store.update(|settings| settings.sound_effects = enabled)?;
    Ok(view(&app, &store))
}

#[tauri::command]
pub fn set_text_size(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    size: TextSize,
) -> Result<SettingsView, SettingsError> {
    if size == TextSize::Unknown {
        return Err(SettingsError::UnknownTextSize);
    }
    store.update(|settings| settings.text_size = size)?;
    Ok(view(&app, &store))
}

#[tauri::command]
pub fn set_check_for_updates(
    app: AppHandle,
    store: State<'_, SettingsStore>,
    enabled: bool,
) -> Result<SettingsView, SettingsError> {
    store.update(|settings| settings.check_for_updates = enabled)?;
    Ok(view(&app, &store))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_path(name: &str) -> PathBuf {
        let dir =
            std::env::temp_dir().join(format!("reaper-settings-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir.join(FILE_NAME)
    }

    #[test]
    fn detects_app_translocation() {
        assert!(is_translocated(Path::new(
            "/private/var/folders/x1/abc/T/AppTranslocation/0F3A-11/d/Reaper.app/Contents/MacOS/reaper"
        )));
        assert!(!is_translocated(Path::new(
            "/Applications/Reaper.app/Contents/MacOS/reaper"
        )));
        assert!(!is_translocated(Path::new(
            "/Users/me/Downloads/AppTranslocation-notes/Reaper.app/Contents/MacOS/reaper"
        )));
    }

    #[test]
    fn defaults_to_option_command_k_and_three_seconds() {
        let settings = Settings::default();
        assert_eq!(settings.shortcut, "alt+super+KeyK");
        assert_eq!(settings.grace_period(), Duration::from_secs(3));
        assert!(!settings.menu_bar_only);
        assert!(!settings.welcome_done);
        assert!(!settings.sound_effects);
        assert!(settings.check_for_updates);
        assert_eq!(settings.last_update_check, None);
    }

    #[test]
    fn checks_for_updates_unless_turned_off() {
        assert!(Settings::from_json(r#"{"welcomeDone":true}"#).check_for_updates);
        assert!(!Settings::from_json(r#"{"checkForUpdates":false}"#).check_for_updates);
        let read = Settings::from_json(r#"{"lastUpdateCheck":1800000000,"gracePeriodSecs":7}"#);
        assert_eq!(read.last_update_check, Some(1_800_000_000));
        assert_eq!(read.grace_period_secs, 7);
    }

    #[test]
    fn shows_the_welcome_until_it_is_done() {
        assert!(Settings::from_json(r#"{"welcomeDone":true}"#).welcome_done);
        assert!(!Settings::from_json(r#"{"gracePeriodSecs":7}"#).welcome_done);
    }

    #[test]
    fn reads_menu_bar_only_and_keeps_older_files_in_normal_mode() {
        assert!(Settings::from_json(r#"{"menuBarOnly":true}"#).menu_bar_only);
        let older = Settings::from_json(r#"{"shortcut":"control+alt+KeyR","gracePeriodSecs":7}"#);
        assert!(!older.menu_bar_only);
    }

    #[test]
    fn sound_effects_stay_off_for_older_files() {
        assert!(Settings::from_json(r#"{"soundEffects":true}"#).sound_effects);
        assert!(!Settings::from_json(r#"{"welcomeDone":true}"#).sound_effects);
    }

    #[test]
    fn reads_the_text_size_and_falls_back_to_default() {
        assert_eq!(
            Settings::from_json(r#"{"textSize":"large"}"#).text_size,
            TextSize::Large
        );
        assert_eq!(Settings::from_json("{}").text_size, TextSize::Default);
        let unknown = Settings::from_json(r#"{"textSize":"huge","gracePeriodSecs":7}"#);
        assert_eq!(unknown.text_size, TextSize::Default);
        assert_eq!(unknown.grace_period_secs, 7);
    }

    #[test]
    fn reads_saved_settings() {
        let settings =
            Settings::from_json(r#"{"shortcut":"control+alt+KeyR","gracePeriodSecs":7}"#);
        assert_eq!(settings.shortcut, "control+alt+KeyR");
        assert_eq!(settings.grace_period_secs, 7);
    }

    #[test]
    fn replaces_only_the_bad_values() {
        let settings = Settings::from_json(r#"{"shortcut":"shift+KeyK","gracePeriodSecs":7}"#);
        assert_eq!(settings.shortcut, shortcut::DEFAULT_SHORTCUT);
        assert_eq!(settings.grace_period_secs, 7);

        let settings =
            Settings::from_json(r#"{"shortcut":"control+alt+KeyR","gracePeriodSecs":0}"#);
        assert_eq!(settings.shortcut, "control+alt+KeyR");
        assert_eq!(settings.grace_period_secs, 3);
        assert_eq!(
            Settings::from_json(r#"{"gracePeriodSecs":11}"#).grace_period_secs,
            3
        );
    }

    #[test]
    fn a_value_of_the_wrong_type_resets_only_its_own_field() {
        let settings = Settings::from_json(
            r#"{"shortcut":"control+alt+KeyR","gracePeriodSecs":300,"menuBarOnly":"yes",
                "welcomeDone":true,"lastUpdateCheck":-5,"textSize":"large"}"#,
        );
        assert_eq!(settings.shortcut, "control+alt+KeyR");
        assert_eq!(settings.grace_period_secs, 3);
        assert!(!settings.menu_bar_only);
        assert!(settings.welcome_done);
        assert_eq!(settings.last_update_check, None);
        assert_eq!(settings.text_size, TextSize::Large);
    }

    #[test]
    fn ignores_unknown_fields_and_non_objects() {
        let settings = Settings::from_json(r#"{"welcomeDone":true,"fromTheFuture":[1]}"#);
        assert!(settings.welcome_done);
        assert_eq!(Settings::from_json("[]"), Settings::default());
        assert_eq!(Settings::from_json("null"), Settings::default());
    }

    #[test]
    fn concurrent_updates_never_undo_each_other() {
        let path = temp_path("concurrent");
        let store = SettingsStore::load(path.clone());
        let count_up = |settings: &mut Settings| {
            settings.last_update_check = Some(settings.last_update_check.unwrap_or(0) + 1);
        };
        std::thread::scope(|scope| {
            for _ in 0..4 {
                scope.spawn(|| {
                    for _ in 0..50 {
                        store.update(count_up).unwrap();
                    }
                });
            }
        });
        assert_eq!(store.get().last_update_check, Some(200));
        let reloaded = SettingsStore::load(path.clone());
        assert_eq!(reloaded.get().last_update_check, Some(200));
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }

    #[test]
    fn unreadable_json_falls_back_to_defaults() {
        assert_eq!(Settings::from_json("not json"), Settings::default());
        assert_eq!(Settings::from_json("{}"), Settings::default());
    }

    #[test]
    fn settings_survive_a_restart() {
        let path = temp_path("restart");
        let store = SettingsStore::load(path.clone());
        assert_eq!(store.get(), Settings::default());
        store
            .update(|settings| {
                settings.grace_period_secs = 9;
                settings.menu_bar_only = true;
                settings.welcome_done = true;
                settings.sound_effects = true;
                settings.text_size = TextSize::Large;
                settings.check_for_updates = false;
            })
            .unwrap();
        store.record_update_check(1_800_000_000).unwrap();

        let reloaded = SettingsStore::load(path.clone());
        assert_eq!(reloaded.get().grace_period_secs, 9);
        assert!(reloaded.get().menu_bar_only);
        assert!(reloaded.get().welcome_done);
        assert!(reloaded.get().sound_effects);
        assert_eq!(reloaded.get().text_size, TextSize::Large);
        assert!(!reloaded.get().check_for_updates);
        assert_eq!(reloaded.get().last_update_check, Some(1_800_000_000));
        assert!(!path.with_extension("json.partial").exists());
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }
}
