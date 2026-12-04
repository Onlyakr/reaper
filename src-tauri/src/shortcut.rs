use std::str::FromStr;
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, Ordering};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State, Wry};
use tauri_plugin_global_shortcut::{
    Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutEvent, ShortcutState,
};

use crate::popover;

/// ⌥⌘K: not a macOS system shortcut. Firefox uses it for the web console; a global shortcut
/// wins over an App's own, so Firefox users may want another one.
pub const DEFAULT_SHORTCUT: &str = "alt+super+KeyK";
pub const SHORTCUT_FAILED: &str = "shortcut-failed";

#[derive(Debug, Clone, thiserror::Error, PartialEq, Eq)]
pub enum ShortcutError {
    #[error("\"{0}\" is not a shortcut")]
    Invalid(String),
    #[error("a shortcut needs ⌘, ⌥ or ⌃")]
    NoModifier,
    #[error("could not register {0}: another app already uses it")]
    Conflict(String),
}

/// The shortcut Reaper tried to register and why it failed, if it did.
#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutStatus {
    pub shortcut: String,
    pub label: String,
    pub error: Option<String>,
}

#[derive(Default)]
pub struct ShortcutRegistry {
    status: Mutex<ShortcutStatus>,
    /// While the Settings recorder listens, a press of the current shortcut must not hide the window.
    recording: AtomicBool,
}

/// Parses and checks a shortcut. Shift alone is not enough: Shift+K would end typing a capital K.
pub fn parse(text: &str) -> Result<Shortcut, ShortcutError> {
    let shortcut = Shortcut::from_str(text).map_err(|_| ShortcutError::Invalid(text.to_owned()))?;
    if !shortcut
        .mods
        .intersects(Modifiers::SUPER | Modifiers::ALT | Modifiers::CONTROL)
    {
        return Err(ShortcutError::NoModifier);
    }
    Ok(shortcut)
}

/// The shortcut as macOS menus write it: ⌃⌥⇧⌘ then the key.
pub fn label(shortcut: &Shortcut) -> String {
    let mut label = String::new();
    for (modifier, symbol) in [
        (Modifiers::CONTROL, '⌃'),
        (Modifiers::ALT, '⌥'),
        (Modifiers::SHIFT, '⇧'),
        (Modifiers::SUPER, '⌘'),
    ] {
        if shortcut.mods.contains(modifier) {
            label.push(symbol);
        }
    }
    label.push_str(&key_label(shortcut.key));
    label
}

fn key_label(key: Code) -> String {
    let name = key.to_string();
    let short = name
        .strip_prefix("Key")
        .or_else(|| name.strip_prefix("Digit"))
        .unwrap_or(&name);
    match key {
        Code::Space => "Space".to_owned(),
        Code::Enter => "↩".to_owned(),
        Code::ArrowUp => "↑".to_owned(),
        Code::ArrowDown => "↓".to_owned(),
        Code::ArrowLeft => "←".to_owned(),
        Code::ArrowRight => "→".to_owned(),
        Code::Comma => ",".to_owned(),
        Code::Period => ".".to_owned(),
        Code::Slash => "/".to_owned(),
        Code::Semicolon => ";".to_owned(),
        Code::Quote => "'".to_owned(),
        Code::BracketLeft => "[".to_owned(),
        Code::BracketRight => "]".to_owned(),
        Code::Backslash => "\\".to_owned(),
        Code::Backquote => "`".to_owned(),
        Code::Minus => "-".to_owned(),
        Code::Equal => "=".to_owned(),
        _ => short.to_owned(),
    }
}

/// The global shortcut plugin, with Reaper's handler: a press shows and focuses the window,
/// or hides it when it is already in front.
pub fn plugin() -> tauri::plugin::TauriPlugin<Wry> {
    tauri_plugin_global_shortcut::Builder::new()
        .with_handler(
            |app: &AppHandle, _shortcut: &Shortcut, event: ShortcutEvent| {
                let recording = app
                    .state::<ShortcutRegistry>()
                    .recording
                    .load(Ordering::SeqCst);
                if event.state == ShortcutState::Pressed && !recording {
                    popover::toggle(app, None);
                }
            },
        )
        .build()
}

/// Registers `text` as the global shortcut. A failure is recorded for `shortcut_status`,
/// logged and sent to the UI as `shortcut-failed`, never dropped.
pub fn register(app: &AppHandle, text: &str) -> Result<(), ShortcutError> {
    let result = parse(text).and_then(|shortcut| {
        app.global_shortcut()
            .register(shortcut)
            .map_err(|_| ShortcutError::Conflict(label(&shortcut)))
            .map(|()| shortcut)
    });
    let status = ShortcutStatus {
        shortcut: text.to_owned(),
        label: parse(text)
            .map(|shortcut| label(&shortcut))
            .unwrap_or_default(),
        error: result.as_ref().err().map(ToString::to_string),
    };
    if let Some(error) = &status.error {
        eprintln!("reaper: {error}");
        if let Err(emit_error) = app.emit(SHORTCUT_FAILED, &status) {
            eprintln!("reaper: could not report the shortcut failure: {emit_error}");
        }
    }
    store(app, status);
    result.map(|_| ())
}

fn current(app: &AppHandle) -> ShortcutStatus {
    shortcut_status(app.state::<ShortcutRegistry>())
}

fn store(app: &AppHandle, status: ShortcutStatus) {
    if let Ok(mut current) = app.state::<ShortcutRegistry>().status.lock() {
        *current = status;
    }
}

/// Swaps the global shortcut for `text`. If the new one cannot be registered, the old one is
/// put back, so a conflict never leaves Reaper without a shortcut that worked before.
pub fn change(app: &AppHandle, text: &str) -> Result<ShortcutStatus, ShortcutError> {
    let new = parse(text)?;
    let before = current(app);
    let old = parse(&before.shortcut)
        .ok()
        .filter(|_| before.error.is_none());
    if old == Some(new) {
        return Ok(before);
    }
    let shortcuts = app.global_shortcut();
    if let Some(old) = old
        && let Err(error) = shortcuts.unregister(old)
    {
        eprintln!("reaper: could not unregister {}: {error}", label(&old));
    }
    if shortcuts.register(new).is_ok() {
        let status = ShortcutStatus {
            shortcut: new.into_string(),
            label: label(&new),
            error: None,
        };
        store(app, status.clone());
        return Ok(status);
    }
    if let Some(old) = old
        && shortcuts.register(old).is_err()
    {
        let error = ShortcutError::Conflict(label(&old));
        eprintln!("reaper: {error}");
        store(
            app,
            ShortcutStatus {
                error: Some(error.to_string()),
                ..before
            },
        );
    }
    Err(ShortcutError::Conflict(label(&new)))
}

#[tauri::command]
pub fn set_shortcut_recording(state: State<'_, ShortcutRegistry>, recording: bool) {
    state.recording.store(recording, Ordering::SeqCst);
}

/// The UI asks on load, since a failure at startup happens before it can listen.
#[tauri::command]
pub fn shortcut_status(state: State<'_, ShortcutRegistry>) -> ShortcutStatus {
    state
        .status
        .lock()
        .map(|status| status.clone())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_is_option_command_k() {
        let shortcut = parse(DEFAULT_SHORTCUT).unwrap();
        assert_eq!(shortcut.mods, Modifiers::ALT | Modifiers::SUPER);
        assert_eq!(shortcut.key, Code::KeyK);
        assert_eq!(label(&shortcut), "⌥⌘K");
    }

    #[test]
    fn labels_follow_the_macos_modifier_order() {
        let shortcut = parse("super+shift+alt+control+Digit1").unwrap();
        assert_eq!(label(&shortcut), "⌃⌥⇧⌘1");
        assert_eq!(label(&parse("control+Space").unwrap()), "⌃Space");
    }

    #[test]
    fn refuses_a_shortcut_without_command_option_or_control() {
        assert_eq!(parse("KeyK"), Err(ShortcutError::NoModifier));
        assert_eq!(parse("shift+KeyK"), Err(ShortcutError::NoModifier));
    }

    #[test]
    fn refuses_text_that_is_not_a_shortcut() {
        assert_eq!(
            parse("super+"),
            Err(ShortcutError::Invalid("super+".to_owned()))
        );
        assert!(matches!(parse("hello"), Err(ShortcutError::Invalid(_))));
    }
}
