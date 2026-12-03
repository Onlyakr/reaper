# Reaper: Plan

Scope is in [PRD.md](PRD.md). Each milestone ends with a build the owner uses daily. Live status: the GitHub milestones (percent done) and their issues. Work the frontier: any ticket whose blockers are closed.

## v1: Apps and Ports

| #   | Ticket                                                                                                    | Blocked by |
| --- | --------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | Scaffold: Tauri 2 + React + Vite+ window, tokens from DESIGN.md, `ready` script, CI, README commands      | none       |
| 2   | Apps tab: list running Apps with icons, live update on launch and quit                                    | 1          |
| 3   | Quit and Force Quit an App from its row, Force Quit confirmed, outcome toast                              | 2          |
| 4   | Ports tab: list Listening Ports with search, `lsof` parser with tests                                     | 1          |
| 5   | Kill an Own Process from the Ports tab: Kill policy and killer with tests, confirm, outcome toast         | 4          |
| 6   | Release build: installable `Reaper.app`, tag `v0.1.0`, GitHub Release                                     | 3, 5       |

## v2: Processes, Elevation, bulk

| #   | Ticket                                                                                                    | Blocked by |
| --- | --------------------------------------------------------------------------------------------------------- | ---------- |
| 7   | Processes tab: top CPU and memory, sort, search, Kill through the same path                               | 5          |
| 8   | Elevation: Kill a Foreign Process through the macOS admin dialog (ADR 0002)                               | 5          |
| 9   | Select several rows, end them together, "Quit all except selected", summary toast                         | 3, 5       |
| 10  | Keyboard: shortcuts and focus walk from DESIGN.md                                                         | 3, 5       |

## v3: Always at hand

| #   | Ticket                                                                                                    | Blocked by |
| --- | --------------------------------------------------------------------------------------------------------- | ---------- |
| 11  | Menu bar mode: tray icon, popover window, no Dock icon                                                    | 6          |
| 12  | Global shortcut to open Reaper from any App                                                               | 11         |
| 13  | Settings: launch at login, shortcut, Grace Period                                                         | 11         |

Ticket numbers here are plan order; the GitHub issue numbers are linked once published.
