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
- macOS may cache the authorization for a few minutes, so a second Kill may not prompt.
- If Elevation becomes frequent, revisit option 3 in a new ADR.
