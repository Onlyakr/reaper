# Reaper: Plan

Scope is in [PRD.md](PRD.md) (issue #1). Each milestone ends with a build the owner uses daily. Live status: the GitHub milestones (percent done) and their issues. Work the frontier: any ticket whose blockers are closed.

## v1: Apps and Ports

| Issue | Ticket                                                                                               | Blocked by |
| ----- | ---------------------------------------------------------------------------------------------------- | ---------- |
| #2    | Scaffold: Tauri 2 + React + Vite+ window, tokens from DESIGN.md, `ready` script, CI, README commands | none       |
| #3    | Apps tab: list running Apps with icons, live update on launch and quit                               | #2         |
| #4    | Quit and Force Quit an App from its row, Force Quit confirmed, outcome toast                         | #3         |
| #5    | Ports tab: list Listening Ports with search, `lsof` parser with tests                                | #2         |
| #6    | Kill an Own Process from the Ports tab: Kill policy and killer with tests, confirm, outcome toast    | #5         |
| #7    | Release build: installable `Reaper.app`, tag `v0.1.0`, GitHub Release                                | #4, #6     |

## v2: Processes, Elevation, bulk

| Issue | Ticket                                                                            | Blocked by |
| ----- | --------------------------------------------------------------------------------- | ---------- |
| #8    | Processes tab: top CPU and memory, sort, search, Kill through the same path       | #6         |
| #9    | Elevation: Kill a Foreign Process through the macOS admin dialog (ADR 0002)       | #6         |
| #10   | Select several rows, end them together, "Quit all except selected", summary toast | #4, #6     |
| #11   | Keyboard: shortcuts and focus walk from DESIGN.md                                 | #4, #6     |

## v3: Always at hand

| Issue | Ticket                                                 | Blocked by |
| ----- | ------------------------------------------------------ | ---------- |
| #12   | Menu bar mode: tray icon, popover window, no Dock icon | #7         |
| #13   | Global shortcut to open Reaper from any App            | #12        |
| #14   | Settings: launch at login, shortcut, Grace Period      | #12        |
