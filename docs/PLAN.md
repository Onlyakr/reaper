# Reaper: Plan

Scope is in [PRD.md](PRD.md). Live status is in the GitHub milestones and issues. Work the frontier: any open issue whose blockers are closed.

## Shipped

| Milestone              | What                                                                                                                                                                                                 | Issues     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| v1: Apps and Ports     | Apps tab with Quit and Force Quit, Ports tab with Kill, Kill policy, installable `Reaper.app`                                                                                                        | #2 to #7   |
| v2: Processes and bulk | Processes tab, Elevation (ADR 0002), end several Targets at once, full keyboard control                                                                                                              | #8 to #11  |
| v3: Always at hand     | Menu bar icon, global shortcut, Settings with launch at login and Grace Period                                                                                                                       | #12 to #14 |
| v4: Easy to use        | Opaque Ink window (ADR 0003), labelled actions and status words, Help and Welcome, accessibility, Commands (⌘K), sounds, Protected WebKit helpers (ADR 0004), demo mode, DMG, auto-update (ADR 0005) | #34 to #66 |

## Left

- Generate the updater signing key, put the public key in `src-tauri/tauri.conf.json` and the private key in the repository secrets. Until then the release workflow stops before building (ADR 0005).
- Publish the first Release. v0.1.0 and v0.2.0 are still drafts, so the README's download link has nothing to offer yet.
- Landing page (#45).
