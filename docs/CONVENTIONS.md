# Reaper: Conventions

## Git

- **Branches**: `main` always builds. Work on short branches named `feat/…`, `fix/…`, `chore/…`, `docs/…`, with the issue number when there is one: `feat/12-ports-tab`.
- **Commits** follow [Conventional Commits](https://www.conventionalcommits.org): `type(scope): summary`, imperative and lower case, no period.
  - Types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`, `perf`.
  - Scopes: `apps`, `ports`, `processes`, `kill`, `ui`, `tray`, `core`, `build`. Leave it out when the change spans many.
  - Example: `feat(ports): kill the process behind a listening port`.
  - A breaking change adds `!`: `feat(core)!: rename EndOutcome variants`.
- **Pull requests**: one change each, linked to its issue with `Closes #N`, squash-merged. The title is the squash commit, so it follows Conventional Commits. The body follows [the template](../.github/pull_request_template.md): **Why**, **What**, **Verified**.
- **Authorship**: commits and pull requests carry only the change; no tool or co-author attribution lines.
- **Releases**: tag `vX.Y.Z` on `main` at the end of each milestone and attach the built `.app` zip to a GitHub Release.

## Issues

- Every piece of work is a GitHub issue in a milestone (`v1`, `v2`, `v3`). Progress is the milestone's percentage.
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

1. **Rust unit tests** for pure logic: `parse_lsof`, `kill_policy`, the Elevation command builder, Process sorting. Next to the code, in `#[cfg(test)] mod tests`.
2. **Vitest** for pure UI logic: search, sort, bulk outcome summaries. Files end in `.test.ts`, beside the code.
3. **No automated UI tests.** Run the app and check the change by hand; list what you checked under **Verified** in the pull request.

Test names say the behavior: `refuses_launchd`, `parses_ipv6_listener`.

## Before a pull request

Run the full check (`ready` script, added with the scaffold): UI format, lint, typecheck and tests, then `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`. CI runs the same.

The pre-commit hook runs `vp staged`: it formats and lints staged files and runs `rustfmt` on staged Rust. `vp install` installs it.
