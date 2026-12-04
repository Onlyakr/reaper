# Reaper

A small macOS tool to Quit Apps, Kill the Process holding a port, and Kill any Process, from one window.

Status: v1 in progress. See [docs/PLAN.md](docs/PLAN.md).

## Install

Needs macOS 13+ on Apple Silicon.

1. Download `Reaper.dmg` from the latest [GitHub Release](https://github.com/Onlyakr/reaper/releases) (or `Reaper.zip`), or build both yourself with `vp run release` (writes `dist-release/`).
2. Open the DMG and drag `Reaper` onto `Applications` (from the zip: unzip and move `Reaper.app` to `/Applications`).
3. Check the download (optional): `shasum -a 256 Reaper.dmg` should match `Reaper.dmg.sha256` on the Release page.
4. Reaper is ad-hoc signed and not notarized (no paid Apple Developer ID), so macOS blocks the first open:
   - **macOS 15 and later:** open `Reaper.app` once and close the warning, then go to **System Settings > Privacy & Security**, scroll down and click **Open Anyway**, and confirm with your password.
   - **macOS 13 and 14:** right-click `Reaper.app`, choose **Open**, then **Open** again.
5. Keep Reaper in `/Applications`: launch at login refuses to turn on while Reaper runs from Downloads.

From a terminal instead of step 4:

```sh
xattr -dr com.apple.quarantine /Applications/Reaper.app
```

Reaper only connects to GitHub to check for updates, and you can turn that off (Settings > Check for updates automatically). It sends no data about you or your Mac, and collects nothing.

## Updates

Reaper checks for a new version at most once a day, or when you choose **Check for Updates…** in the menu bar menu, the app menu or Commands (⌘K). Updates are signed, and Reaper checks the signature before it installs one. See [docs/adr/0005-update-feed.md](docs/adr/0005-update-feed.md).

## Setup

Needs macOS 13+ on Apple Silicon, Xcode (license accepted), [Rust](https://rustup.rs) stable and [Vite+](https://viteplus.dev) (`vp`). Node 26 and pnpm are picked up from `.node-version` and `package.json`.

```sh
vp install        # dependencies and the pre-commit hook
```

## Commands

| Command                                     | What it does                                                         |
| ------------------------------------------- | -------------------------------------------------------------------- |
| `vp exec tauri dev`                         | Run the app with hot reload                                          |
| `vp run ready`                              | Full check: UI format, lint, typecheck, tests, cargo fmt/clippy/test |
| `vp check --fix`                            | Format and lint the UI                                               |
| `vp test`                                   | UI unit tests (Vitest)                                               |
| `vp exec tauri build`                       | Release build of `Reaper.app` in `src-tauri/target/release/bundle`   |
| `vp exec tauri build --debug --bundles app` | Debug build, as CI runs it                                           |
| `vp run release`                            | Ad-hoc signed release build, zipped to `dist-release/Reaper.zip`     |
| `git tag vX.Y.Z && git push origin vX.Y.Z`  | Release workflow: signed build as a draft pre-release (ADR 0005)     |

See [docs/CONVENTIONS.md](docs/CONVENTIONS.md) before opening a pull request.

## Screenshots

Take screenshots in demo mode, so no real Apps, Ports or Processes from your Mac are published:

```sh
REAPER_DEMO=1 vp exec tauri dev
```

Every list shows the same sample data, and a **Demo** chip sits in the status bar. Quit, Force Quit and Kill only pretend: after a short pause the row goes away, but nothing on the Mac is ended and no admin dialog opens. Ended rows come back the next time Reaper starts. Apps show their real icon when that App is installed, otherwise a letter.

Demo mode is read only from the environment at launch; no setting turns it on.

## License

[MIT](LICENSE). Some UI components come from [React Bits](https://reactbits.dev) (MIT with the Commons Clause: they may not be sold on their own). Security reports: see [SECURITY.md](SECURITY.md).
