# Reaper: Product Requirements

Status: draft for v1 to v3. Published as the PRD issue on GitHub; this file is the source of truth.

## Problem Statement

On macOS, ending things is scattered. To Quit an App I have to switch to it (or find it in the Dock) and press ⌘Q, one App at a time. When a dev server hangs on port 3000 or 5173, I open a terminal, run `lsof -i :3000`, copy the PID and run `kill`. When the Mac runs hot or slow, I open Activity Monitor and hunt through hundreds of rows. Processes run by root cannot be ended at all without dropping to `sudo` in a terminal.

## Solution

Reaper is a small macOS tool with one window (later a menu bar popover) that shows everything I might want to end, in three tabs:

- **Apps**: running Apps with their icons. Quit one or several in a click, or Force Quit a frozen one.
- **Ports**: Listening Ports with the Process behind each. Kill the Process holding a port in a click.
- **Processes**: the Processes using the most CPU or memory. Kill any of them.

Own Processes end directly. Foreign Processes end after Elevation through macOS's own password dialog. Protected Processes can never be ended, so the tool cannot break the session.

## User Stories

### Apps

1. As a Mac user, I want to see every running App with its icon and name in one list, so that I can tell at a glance what is open.
2. As a Mac user, I want to Quit an App from the list without switching to it, so that ending it takes one click.
3. As a Mac user, I want an App to get the normal Quit request, so that it can ask me to save unsaved work.
4. As a Mac user, I want the list to update by itself when an App launches or quits, so that I never act on stale data.
5. As a Mac user, I want to Force Quit an App that does not respond, so that I do not need the system Force Quit window.
6. As a Mac user, I want Force Quit to ask me to confirm, so that I do not lose unsaved work by a misclick.
7. As a Mac user, I want Finder and Reaper itself left out of the Apps list, so that I cannot Quit what I need to keep working.
8. As a Mac user, I want to see which App is in front and which are hidden, so that I recognize them quickly.

### Ports

9. As a web developer, I want to see every Listening Port with its port number, address, Process name and PID, so that I can find what holds port 3000.
10. As a web developer, I want to Kill the Process behind a Listening Port in one click, so that I can restart my dev server without a terminal.
11. As a web developer, I want Kill to try `SIGTERM` first and use `SIGKILL` only after the Grace Period, so that servers get the chance to shut down cleanly.
12. As a web developer, I want to search the Ports list by port number or Process name, so that I find my server among many.
13. As a web developer, I want to refresh the Ports list on demand and when the window gains focus, so that it reflects what is running now.
14. As a web developer, I want to see when a Kill succeeded, needed `SIGKILL`, or failed and why, so that I know whether the port is free.

### Processes

15. As a Mac user, I want to see the Processes using the most CPU or memory, so that I can find what slows my Mac.
16. As a Mac user, I want to sort Processes by CPU, memory or name, so that I can look at them the way I need.
17. As a Mac user, I want to search Processes by name or PID, so that I can find a specific one.
18. As a Mac user, I want to see which user runs each Process, so that I know whether ending it needs Elevation.
19. As a Mac user, I want to Kill any Process that is not Protected, so that I can end runaway work.

### Elevation and safety

20. As a Mac user, I want to Kill a Foreign Process after entering my admin password in the macOS password dialog, so that I can end root Processes without a terminal.
21. As a Mac user, I want Reaper to never see or store my password, so that the tool cannot leak it.
22. As a Mac user, I want to be told before the dialog opens that the Target belongs to another user, so that I know why my password is asked.
23. As a Mac user, I want Protected Processes shown as not endable, with the reason, so that I cannot crash my session by accident.
24. As a Mac user, I want Kill of any Process to ask me to confirm, while a normal Quit of an App does not, so that safe actions stay fast and risky ones stay deliberate.
25. As a Mac user, I want a clear message when cancelling the password dialog, so that I know nothing happened.

### Several at once

26. As a Mac user, I want to select several Targets and end them together, so that I can clean up in one step.
27. As a Mac user, I want "Quit all Apps except the selected ones", so that I can clear my desk before focusing.
28. As a Mac user, I want a summary after a bulk action of what ended and what did not, so that I can follow up on failures.

### Always at hand

29. As a Mac user, I want Reaper in the menu bar, and optionally with no Dock icon, so that it is always one click away and never in the way.
30. As a Mac user, I want a global keyboard shortcut to open Reaper from any App, so that I do not need the mouse.
31. As a Mac user, I want to use the lists and actions with the keyboard alone, so that it is as fast as a terminal.
32. As a Mac user, I want Reaper to start at login if I choose, so that it is ready after a restart.
33. As a Mac user, I want Reaper to follow the system light or dark appearance, so that it looks at home on macOS.
34. As a Mac user, I want to install Reaper as a normal `.app` in Applications, so that I use it like any other tool.

## Implementation Decisions

- **Platform**: macOS only, Apple Silicon first. Tauri 2 with a React frontend. Reasons in ADR 0001.
- **Two halves**: the Rust core owns every system call. The React UI never runs commands; it calls a small set of typed Tauri commands and listens to events. No Tauri shell plugin is exposed to the UI.
- **Modules** (Rust core):
  - **Apps**: list running Apps (PID, name, bundle id, icon, active, hidden), Quit and Force Quit by PID, and emit an "apps changed" event on App launch and termination. Thin wrapper over AppKit (`NSWorkspace`, `NSRunningApplication`).
  - **Ports**: list Listening Ports by running `lsof` with fixed arguments and parsing its machine-readable output. The parser is a pure function.
  - **Processes**: a snapshot of all Processes (PID, name, user, CPU, memory) from the `sysinfo` crate, sorted and trimmed.
  - **Kill policy** (the deep module): given a Target and the current user, decide one of _refuse (Protected, with reason)_, _kill directly_ or _needs Elevation_. Pure, no system calls.
  - **Killer**: carry out a Kill: `SIGTERM`, poll during the Grace Period, `SIGKILL` if needed, report the outcome. For Elevation it builds the `osascript ... with administrator privileges` call from a validated integer PID only.
- **Command interface** (UI to core): list Apps, Quit App (PID, force), list Listening Ports, list Processes, Kill (PID). Each returns data or a typed error the UI can show.
- **Outcome shape**: every end action returns one of _ended_, _ended after SIGKILL_, _refused (reason)_, _cancelled by user_, _failed (reason)_.
- **Bulk actions** run Targets one by one through the same path and collect outcomes.
- **Menu bar mode** (v3) uses Tauri's tray icon. By default Reaper is a normal window and the tray icon opens it; "Menu bar only" shows the window as a popover and hides the Dock icon (ADR 0003).

## Testing Decisions

- A good test checks behavior through the public interface: given input, the result. It does not check how the code gets there, so refactors keep it green.
- **Rust unit tests**: the `lsof` output parser (normal output, IPv4 and IPv6, several ports per Process, empty output, malformed lines), the Kill policy (Protected names and PIDs, Reaper's own PID, Own versus Foreign), the Elevation command builder (only digits reach the script), and Process sorting and trimming.
- **Vitest**: pure UI logic only, such as search and sort of lists and bulk outcome summaries.
- **No automated UI or end-to-end tests**: WKWebView on macOS has no WebDriver, and AppKit calls need a real session. Each pull request that touches behavior lists a manual check run in the real app.
- Prior art: the owner's `pane` repo keeps the same small-suite rule: test only where a wrong result would cost data, safety or trust.

## Out of Scope

- Windows and Linux.
- Mac App Store distribution (the sandbox forbids ending other Apps' Processes).
- Notarization and public distribution in v1 to v3; the build is for the owner's Mac.
- Listening Ports owned by other users. `lsof` without root sees only Own Processes' sockets; showing system ports needs an elevated listing, which is a later idea.
- UDP ports, network traffic, per-Process file handles.
- Restarting Apps or Processes, scheduling Kills, or rules such as "Kill anything on port 3000 at login".
- A privileged helper daemon (`SMAppService`) that removes the password prompt. Revisit only if Elevation becomes frequent.

## Further Notes

- Milestones: **v1** Apps and Ports, **v2** Processes, Elevation and bulk actions, **v3** menu bar, shortcut and login item. Tickets and status in [PLAN.md](PLAN.md) and the GitHub milestones.
- The name: Reaper ends things.
