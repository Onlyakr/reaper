# Reaper: Conventions

## Commands

Setup is in the [README](../README.md#build-from-source).

| Command                                     | What it does                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------- |
| `vp exec tauri dev`                         | Run the app with hot reload                                                       |
| `vp run ready`                              | Full check: UI format, lint, typecheck, tests, cargo fmt, clippy, test            |
| `vp check --fix`                            | Format and lint the UI                                                            |
| `vp test`                                   | UI unit tests (Vitest)                                                            |
| `vp exec tauri build --debug --bundles app` | Debug build, as CI runs it                                                        |
| `vp run release`                            | Ad-hoc signed `Reaper.app` as a DMG and a zip, with checksums, in `dist-release/` |
| `REAPER_DEMO=1 vp exec tauri dev`           | Demo mode, for screenshots                                                        |

Take screenshots in demo mode, so no real Apps, Ports or Processes from your Mac are published. Every list shows the same sample data and a **Demo** chip sits in the status bar. Quit, Force Quit and Kill only pretend: the row goes away, but nothing on the Mac is ended. Only the environment variable turns it on.

## Git

- **Branches**: `main` always builds. Work on short branches named `feat/…`, `fix/…`, `chore/…`, `docs/…`, with the issue number when there is one: `feat/12-ports-tab`.
- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, imperative and lower case, no period.
  - Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`, `perf`.
  - Scopes: `apps`, `ports`, `processes`, `kill`, `ui`, `tray`, `core`, `build`. Leave it out when the change spans many.
  - Example: `feat(ports): kill the process behind a listening port`.
  - A breaking change adds `!`: `feat(core)!: rename EndOutcome variants`.
- **Pull requests**: one change each, linked to its issue with `Closes #N`, squash-merged. The title is the squash commit, so it follows Conventional Commits. The body follows [the template](../.github/pull_request_template.md): **Why**, **What**, **Verified**.
- **Authorship**: commits and pull requests carry only the change; no tool or co-author attribution lines.

## Releases

1. Bump the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml` in a `chore: release X.Y.Z` pull request.
2. After it merges, tag `main`: `git tag vX.Y.Z && git push origin vX.Y.Z`.
3. `.github/workflows/release.yml` checks that the tag matches `tauri.conf.json`, runs `ready`, builds, signs the update bundle and uploads the DMG, zip, checksums and `latest.json` to a draft pre-release.
4. Check the draft, then publish it. Publishing moves the update feed to it (ADR 0005). Publish Releases in version order.

## Issues

- Every piece of work is a GitHub issue in a milestone (`v1`, `v2`, and so on).
- Labels: the triage roles in [docs/agents/triage-labels.md](agents/triage-labels.md), plus GitHub's `bug` and `enhancement`.
- An issue describes behavior and acceptance criteria, not file paths.

## Code

- **Domain words**: names follow [CONTEXT.md](../CONTEXT.md). A new domain word goes there first.
- **TypeScript**: strict. No `any`, no non-null `!` outside tests. Components are function components; state stays local until two tabs need it.
- **Rust**: `cargo fmt`, `cargo clippy -- -D warnings`. No `unwrap()` or `expect()` outside tests and startup. Errors are `thiserror` enums that serialize to the `failed { reason }` outcome.
- **Boundary**: system calls only in Rust; the UI never builds a command string. Data from the UI (a PID) is validated in Rust before use.
- **Comments**: names, types and structure carry the meaning, so most code has none. Write one only for:
  1. Why a choice that looks wrong is right (a platform constraint, an AppKit gotcha).
  2. A pointer to the ADR the code depends on (`ADR 0002`).
  3. A temporary state and when it ends. Not `TODO`, `FIXME` or `XXX`.

  Comments are in English. Never keep commented-out code.

## Tests

Keep the suite small. Write a test where a wrong result would end the wrong Process, leak the password, or show wrong data.

1. **Rust unit tests** for pure logic: `parse_lsof`, `kill_policy`, the Elevation command builder, Process sorting, settings parsing. Next to the code, in `#[cfg(test)] mod tests`.
2. **Vitest** for pure UI logic: search, sort, bulk outcome summaries, the keymap, token contrast. Files end in `.test.ts`, beside the code.
3. **No automated UI tests.** WKWebView has no WebDriver and AppKit calls need a real session. Run the app and check the change by hand; list what you checked under **Verified** in the pull request.

Test names say the behavior: `refuses_own_pid`, `parses_ipv6_and_wildcard_listeners`.

## Before a pull request

Run `vp run ready`: UI format, lint, typecheck and tests, then `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`. CI runs it too, plus dependency audits and a debug build.

The pre-commit hook runs `vp staged`: it formats and lints staged files and runs `rustfmt` on staged Rust. `vp install` installs it.
