<p align="center"><img src="design/brand/lockup.svg" alt="Reaper" width="240"></p>

# Reaper

A small macOS tool to Quit Apps, Kill the Process holding a port, and Kill any Process, from one window.

- **Apps**: Quit one or several running Apps, or Force Quit a frozen one.
- **Ports**: see what listens on port 3000 and Kill it.
- **Processes**: find what uses the most CPU or memory and Kill it. A Process run by another user ends after the macOS password dialog; Reaper never sees the password.

Reaper never ends what keeps macOS running (`launchd`, `WindowServer` and a few others) or itself.

## Install

Needs macOS 13 or later on Apple Silicon.

1. Download `Reaper.dmg` from [GitHub Releases](https://github.com/Onlyakr/reaper/releases).
2. Open the DMG and drag `Reaper` onto `Applications`.
3. Optional: check the download. `shasum -a 256 Reaper.dmg` should match `Reaper.dmg.sha256` on the Release page.
4. Reaper is not notarized (it has no paid Apple Developer ID), so macOS blocks the first open:
   - **macOS 15 and later:** open `Reaper.app` once and close the warning. Then go to **System Settings > Privacy & Security**, scroll down, click **Open Anyway** and confirm with your password.
   - **macOS 13 and 14:** right-click `Reaper.app`, choose **Open**, then **Open** again.
5. Keep Reaper in `/Applications`. Launch at login and updates refuse to work while it runs from Downloads.

Open Reaper from any App with ⌥⌘K, or from the scythe in the menu bar.

## Privacy

Reaper connects only to GitHub, at most once a day, to check for an update, and sends nothing but its version. Turn that off in Settings ("Check for updates automatically"). Updates are signed, and Reaper checks the signature before it installs one ([ADR 0005](docs/adr/0005-update-feed.md)).

## Build from source

Needs Xcode (license accepted), [Rust](https://rustup.rs) stable and [Vite+](https://viteplus.dev) (`vp`). Node and pnpm versions come from `.node-version` and `package.json`.

```sh
vp install          # dependencies and the pre-commit hook
vp exec tauri dev   # run with hot reload
vp run release      # Reaper.app, zipped and as a DMG, in dist-release/
```

[docs/CONVENTIONS.md](docs/CONVENTIONS.md) has the other commands and the rules for pull requests. Report security issues as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Some UI components come from [React Bits](https://reactbits.dev) (MIT with the Commons Clause: they may not be sold on their own).
