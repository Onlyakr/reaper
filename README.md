# Reaper

A small macOS tool to Quit Apps, Kill the Process holding a port, and Kill any Process, from one window.

Status: v1 in progress. See [docs/PLAN.md](docs/PLAN.md).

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

See [docs/CONVENTIONS.md](docs/CONVENTIONS.md) before opening a pull request.
