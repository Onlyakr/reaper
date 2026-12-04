import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// End actions

/** Mirrors `EndOutcome` in src-tauri/src/outcome.rs. */
export type EndOutcome =
  | { kind: "ended" }
  | { kind: "endedAfterSigkill" }
  | { kind: "refused"; reason: string }
  | { kind: "cancelled" }
  | { kind: "failed"; reason: string };

// Apps

export interface RunningApp {
  pid: number;
  name: string;
  bundleId: string | null;
  /** PNG data URL. */
  icon: string | null;
  active: boolean;
  hidden: boolean;
}

export function listApps(): Promise<RunningApp[]> {
  return invoke<RunningApp[]>("list_apps");
}

/** Quit the App, or with `force`, Force Quit it. Waits up to the Grace Period for it to end. */
export function quitApp(pid: number, force: boolean): Promise<EndOutcome> {
  return invoke<EndOutcome>("quit_app", { pid, force });
}

export function onAppsChanged(handler: () => void): Promise<UnlistenFn> {
  return listen("apps-changed", handler);
}

// Kill

/** Mirrors `Access` in src-tauri/src/kill_policy.rs: how a Process may be ended. */
export type Access = "own" | "foreign" | "protected";

/** Kill a Process. With `elevate`, a Foreign Process is ended through the macOS admin dialog. */
export function killProcess(pid: number, elevate: boolean): Promise<EndOutcome> {
  return invoke<EndOutcome>("kill_process", { pid, elevate });
}

// Demo mode

/** True when Reaper was launched with `REAPER_DEMO=1` and shows sample data only. */
export function isDemoMode(): Promise<boolean> {
  return invoke<boolean>("is_demo_mode");
}

// Ports

/** Mirrors `ClassifiedPort` in src-tauri/src/ports.rs. */
export interface ListeningPort {
  port: number;
  address: string;
  pid: number;
  processName: string;
  user: string | null;
  uid: number | null;
  access: Access;
  /** Set only when `access` is "protected". */
  protectedReason: string | null;
}

export function listListeningPorts(): Promise<ListeningPort[]> {
  return invoke<ListeningPort[]>("list_listening_ports");
}

// Processes

/** Mirrors `SortKey` in src-tauri/src/processes.rs. */
export type ProcessSort = "cpu" | "memory" | "name";

/** Mirrors `ProcessInfo` in src-tauri/src/processes.rs. */
export interface ProcessInfo {
  pid: number;
  name: string;
  /** Login name, or null when the user database has no entry for `uid`. */
  user: string | null;
  uid: number | null;
  /** Percent of one core; can pass 100. */
  cpu: number;
  /** Resident memory in bytes. */
  memory: number;
  access: Access;
  /** Set only when `access` is "protected". */
  protectedReason: string | null;
}

/** Takes about 200 ms: Rust samples twice to measure CPU. */
export function listProcesses(sort: ProcessSort, limit: number): Promise<ProcessInfo[]> {
  return invoke<ProcessInfo[]>("list_processes", { sort, limit });
}

// Shortcut

/** Mirrors `ShortcutStatus` in src-tauri/src/shortcut.rs. */
export interface ShortcutStatus {
  /** Accelerator text, e.g. "alt+super+KeyK". */
  shortcut: string;
  /** As macOS menus write it, e.g. "⌥⌘K". */
  label: string;
  /** Why registering failed, or null when the shortcut works. */
  error: string | null;
}

export function shortcutStatus(): Promise<ShortcutStatus> {
  return invoke<ShortcutStatus>("shortcut_status");
}

/** Fired when registering the global shortcut fails, e.g. another app already uses it. */
export function onShortcutFailed(handler: (status: ShortcutStatus) => void): Promise<UnlistenFn> {
  return listen<ShortcutStatus>("shortcut-failed", (event) => handler(event.payload));
}

/** While true, pressing the global shortcut does not toggle the window (the recorder is listening). */
export function setShortcutRecording(recording: boolean): Promise<void> {
  return invoke<void>("set_shortcut_recording", { recording });
}

// Settings

/** Mirrors `SettingsView` in src-tauri/src/settings.rs. */
export interface Settings {
  launchAtLogin: boolean;
  shortcut: ShortcutStatus;
  /** 1 to 10. */
  gracePeriodSecs: number;
  /** No Dock icon; the window is a popover under the tray icon. */
  menuBarOnly: boolean;
  /** The first-run Welcome was finished. */
  welcomeDone: boolean;
  /** Short UI sounds, off by default. */
  soundEffects: boolean;
  textSize: TextSize;
  /** Check GitHub for an Update once a day; on by default. */
  checkForUpdates: boolean;
}

/** Body text 14 px (default) or 16 px (large). */
export type TextSize = "default" | "large";

export function getSettings(): Promise<Settings> {
  return invoke<Settings>("get_settings");
}

export function setLaunchAtLogin(enabled: boolean): Promise<Settings> {
  return invoke<Settings>("set_launch_at_login", { enabled });
}

/** Registers `shortcut` (e.g. "alt+super+KeyK") and saves it; rejects with the reason on a conflict. */
export function setShortcut(shortcut: string): Promise<Settings> {
  return invoke<Settings>("set_shortcut", { shortcut });
}

export function setGracePeriod(secs: number): Promise<Settings> {
  return invoke<Settings>("set_grace_period", { secs });
}

/** Switches the window mode at once and saves it. */
export function setMenuBarOnly(enabled: boolean): Promise<Settings> {
  return invoke<Settings>("set_menu_bar_only", { enabled });
}

/** Remembers that the Welcome was finished, so it shows only on first launch. */
export function setWelcomeDone(done: boolean): Promise<Settings> {
  return invoke<Settings>("set_welcome_done", { done });
}

export function setSoundEffects(enabled: boolean): Promise<Settings> {
  return invoke<Settings>("set_sound_effects", { enabled });
}

export function setTextSize(size: TextSize): Promise<Settings> {
  return invoke<Settings>("set_text_size", { size });
}

export function setCheckForUpdates(enabled: boolean): Promise<Settings> {
  return invoke<Settings>("set_check_for_updates", { enabled });
}

/** Fired when the tray menu's "Settings…" is chosen. */
export function onOpenSettings(handler: () => void): Promise<UnlistenFn> {
  return listen("open-settings", handler);
}

// Updates

/** Mirrors `UpdateCheck` in src-tauri/src/updates.rs. */
export type UpdateCheck =
  | { kind: "upToDate" }
  | { kind: "available"; version: string; currentVersion: string };

export type AvailableUpdate = Extract<UpdateCheck, { kind: "available" }>;

/** Asks GitHub for the update feed (in Rust); rejects with the reason when it cannot. */
export function checkForUpdate(): Promise<UpdateCheck> {
  return invoke<UpdateCheck>("check_for_update");
}

/** Downloads, verifies and installs the Update last offered, then restarts Reaper. */
export function installUpdate(version: string): Promise<void> {
  return invoke<void>("install_update", { version });
}

/** Fired when the once-a-day automatic check finds an Update. */
export function onUpdateAvailable(handler: (update: AvailableUpdate) => void): Promise<UnlistenFn> {
  return listen<AvailableUpdate>("update-available", (event) => handler(event.payload));
}

/** Fired when "Check for Updates…" is chosen in the tray or app menu. */
export function onCheckForUpdates(handler: () => void): Promise<UnlistenFn> {
  return listen("check-for-updates", handler);
}

// Window

/** Closes the menu bar popover; does nothing to a normal window. */
export function hideWindow(): Promise<void> {
  return invoke<void>("hide_window");
}
