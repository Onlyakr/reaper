# 0002: Elevation through the macOS admin dialog

Date: 2026-12-03. Status: accepted.

## Context

Foreign Processes (often root) can only be ended with admin rights. Options:

1. A password field in Reaper, piped to `sudo -S`. Reaper would hold the password in memory and pass it over IPC and into a child process, where a log or crash could leak it.
2. `osascript` with `do shell script ... with administrator privileges`. macOS shows its own password dialog; Reaper never sees the password.
3. A privileged helper registered with `SMAppService`. No repeated prompts, but needs a Developer ID, notarization, and a root daemon to secure.

## Decision

Option 2, one dialog per Kill of one Foreign Process. The script is built from a PID that Rust has parsed as an integer, never from a string the UI sent. The Kill policy refuses Protected Processes before any dialog opens.

## Consequences

- The dialog names `osascript`, not Reaper. The UI says before it opens why the password is asked.
- Expect a password prompt on every Kill as admin. Apple's TN2065 says a `do shell script` authorization is reused for about five minutes, but only within the same script, and Reaper starts a new `osascript` for each Kill. Not yet confirmed by hand on current macOS.
- The dialog's prompt is fixed text plus the PID (`Reaper wants to end process PID <n>.`), so it says who asks without passing any name into the script.
- The PID may be reused while the dialog waits for the password. The root script re-checks the owner (the uid Rust looked up) and the command name (not a Protected name) before each signal, using numbers and fixed text only, and stops with `reaper:changed` if either changed.
- If Elevation becomes frequent, revisit option 3 in a new ADR.
