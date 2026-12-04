# Reaper: Architecture

## Stack

| Layer     | Choice                                                                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shell     | Tauri 2. macOS 13 or later on Apple Silicon                                                                                                                              |
| UI        | React 19, TypeScript strict, Vite through Vite+ (`vp`), Tailwind v4, shadcn/ui on Base UI. Light and dark follow the system                                              |
| Tooling   | Vite+ (`vp`) on pnpm for the UI: `vp check` (format, lint, typecheck), `vp test` (Vitest). `cargo fmt`, `cargo clippy`, `cargo test` for Rust. Node from `.node-version` |
| Core      | Rust (edition 2024). AppKit through `objc2-app-kit` for Apps. `sysinfo` for Processes. `libc` for signals. `/usr/sbin/lsof` for Listening Ports. `thiserror` errors      |
| Plugins   | `tauri-plugin-global-shortcut`, `tauri-plugin-autostart`, `tauri-plugin-updater`. All driven from Rust; the UI gets none of their permissions                            |
| Elevation | `/usr/bin/osascript` running `do shell script ... with administrator privileges` (ADR 0002)                                                                              |
| Build     | `vp run release`: ad-hoc signed `Reaper.app`, packaged as a DMG and a zip with checksums. A `v*` tag runs `release.yml`, which also signs the update bundle (ADR 0005)   |
| CI        | GitHub Actions on `macos-15`, read-only token, actions pinned by SHA: `vp run ready`, `vp pm audit --production`, `cargo audit`, then a debug `tauri build`              |

Add packages with `vp add` and crates with `cargo add`. Every new dependency needs a reason in the pull request.

## Architecture

```
┌──────────────── Reaper.app ────────────────┐
│ WebView (React)          Rust core         │
│  Apps tab   ──invoke──▶  commands          │
│  Ports tab  ◀──result──    ├─ apps         │──▶ AppKit (NSWorkspace)
│  Processes  ◀──event───    ├─ ports        │──▶ lsof
│                            ├─ processes    │──▶ sysinfo
│                            ├─ kill_policy  │   (pure)
│                            ├─ killer       │──▶ kill(2), osascript
│                            └─ updates      │──▶ update feed (HTTPS)
└────────────────────────────────────────────┘
```

- The UI only renders and calls commands. Every system call lives in Rust.
- Tauri capabilities grant the UI only what it calls: event listen and unlisten (events and `onFocusChanged`), and start dragging plus double-click zoom for the drag region. Our own commands need no permission entry. No `shell`, `fs`, `process` or `updater` plugin permission reaches the UI.
- A strict CSP with no remote origins (`object-src`, `base-uri`, `form-action` and `frame-src` are `'none'`); the webview loads nothing from the network. The only network access is the update check, in Rust (ADR 0005).

## Commands and events

| Name                      | In               | Out                                        |
| ------------------------- | ---------------- | ------------------------------------------ |
| `list_apps`               |                  | `RunningApp[]`                             |
| `quit_app`                | `pid`, `force`   | `EndOutcome`                               |
| `list_listening_ports`    |                  | `ListeningPort[]`                          |
| `list_processes`          | `sort`, `limit`  | `ProcessInfo[]`                            |
| `kill_process`            | `pid`, `elevate` | `EndOutcome`                               |
| `is_demo_mode`            |                  | `boolean`                                  |
| `shortcut_status`         |                  | `ShortcutStatus`                           |
| `set_shortcut_recording`  | `recording`      | pauses the shortcut while one is recorded  |
| `get_settings`            |                  | `Settings`                                 |
| `set_*`                   | one value        | `Settings`, or the reason it failed        |
| `check_for_update`        |                  | `UpdateCheck` (`upToDate`, `available`)    |
| `install_update`          | `version`        | restarts Reaper, or the reason it failed   |
| `hide_window`             |                  | hides the popover in Menu bar only mode    |
| event `apps-changed`      |                  | fired on App launch and terminate          |
| event `shortcut-failed`   |                  | `ShortcutStatus`, on a failed registration |
| event `update-available`  |                  | `UpdateCheck`, from the daily check        |
| event `check-for-updates` |                  | "Check for Updates…" chosen in a menu      |
| event `open-settings`     |                  | "Settings…" chosen in the menu bar menu    |

The `set_*` commands are `set_launch_at_login`, `set_shortcut`, `set_grace_period`, `set_menu_bar_only`, `set_welcome_done`, `set_sound_effects`, `set_text_size` and `set_check_for_updates`.

`EndOutcome` (in `outcome.rs`) is a tagged union: `ended`, `endedAfterSigkill`, `refused { reason }`, `cancelled`, `failed { reason }`. TypeScript mirrors of these types and typed `invoke` wrappers live in `src/lib/commands.ts`; change both sides in the same commit.

## Rust modules

- `apps`: AppKit wrapper. Lists Apps with the regular activation policy, minus Finder and Reaper. Icons as PNG data URLs, cached by bundle id. Observes `NSWorkspace` launch and terminate notifications.
- `ports`: runs `lsof -nP -iTCP -sTCP:LISTEN -F pcnLu` and hands stdout to `parse_lsof`, a pure function. Each port is classified through the Kill policy, so a row knows whether it is Own, Foreign or Protected.
- `processes`: `sysinfo` snapshot, refreshed twice for a CPU reading, sorted and limited.
- `kill_policy`: pure `decide(target, current_uid, own_pid) -> Decision`.
- `killer`: carries out a Decision. Grace Period from Settings (1 to 10 s, default 3 s), polling every 100 ms. It records the Process start time at lookup and sends SIGKILL only if it still matches, so a PID reused during the Grace Period is never hit. A Foreign Process is ended only when the UI passes `elevate` (Kill as admin).
- `elevation`: builds the osascript argv from integers only (PID, expected uid, poll count). One privileged shell re-checks the owner and command name, sends SIGTERM, re-checks, then SIGKILL after the Grace Period, and prints a marker saying which ended it (or `reaper:changed`), so each Kill shows one dialog.
- `tray`: the menu bar icon (a template image, so macOS tints it) and its menu: Open Reaper, Settings…, Check for Updates…, Quit Reaper. Also the app menu: the macOS default menu with Check for Updates… after About Reaper.
- `popover`: window modes (ADR 0003). By default the window is a normal window and the tray icon opens or focuses it. In Menu bar only mode Reaper runs with the accessory activation policy (no Dock icon); the window opens under the tray icon, clamped to the screen, and hides on blur, except while the Elevation admin dialog is open so the Kill's outcome stays in view.
- `shortcut`: the global shortcut (default ⌥⌘K), registered from Rust. A press shows and focuses the window, or hides it when it is in front. A failed registration is logged, kept for `shortcut_status` and emitted as `shortcut-failed`.
- `settings`: `settings.json` in the app config dir (`~/Library/Application Support/dev.onlyakr.reaper/`), read and written by Rust with `serde_json`: shortcut, Grace Period, Menu bar only (switches the window mode at once, no restart), Welcome done, Sound effects, Text size, Check for updates automatically (default on) and the last check time. Bad values fall back one by one to the defaults; writes go to a temporary file, then rename. Launch at login is not stored: the LaunchAgent plist that `tauri-plugin-autostart` writes to `~/Library/LaunchAgents` is the truth. Turning it on is refused while App Translocation is on.
- `updates`: the Tauri Updater, driven from Rust (ADR 0005). A thread wakes every hour and checks the fixed `latest.json` when the pure `automatic_check_due` says a day has passed and the setting is on; an Update found is kept and announced with `update-available`. Debug builds and demo mode never check on their own. `check_for_update` checks on demand; `install_update` installs only the version last offered, verifies its signature, replaces the bundle and restarts. Refused while App Translocation is on.
- `demo`: demo mode for screenshots, on only when Reaper is launched with `REAPER_DEMO=1` (read once at startup; no UI or setting can turn it on). The three `list_*` commands return fixed sample data, and `quit_app` and `kill_process` wait 400 ms and return `ended` without calling AppKit, a signal or Elevation. Ended rows stay out of later lists until Reaper quits.
- `outcome`: `EndOutcome`, the result of every end action.

Protected Processes: PID 0, PID 1, Reaper's own PID, Reaper's own child Processes and the helpers macOS holds Reaper responsible for (its WebKit Processes, ADR 0004), and names `launchd`, `kernel_task`, `WindowServer`, `loginwindow`. Changing this list needs an ADR.

## Repo layout

```
src/                 React UI (Vite+)
src-tauri/           Rust core and Tauri config
design/brand/        the scythe mark and app icon (DESIGN.md)
scripts/             release packaging and the update feed
.github/workflows/   CI and the release workflow
docs/                PRD, architecture, conventions, plan, ADRs
```
