# 0004: Reaper's own helper Processes are Protected

Date: 2026-12-04. Status: accepted.

## Context

Reaper already refuses to end itself. Its window is a WKWebView, so it also runs WebKit helper Processes (`com.apple.WebKit.WebContent`, `.Networking`, `.GPU`). They run as the user, so they show up as Own Processes and could be Killed from the Processes tab, which blanks or crashes Reaper's own window. The pre-public security review (#51) asked to protect them.

WebKit helpers are XPC services started by launchd, so their parent PID is 1, not Reaper. Only the "responsible" PID that macOS keeps for each Process links them back to the App that asked for them. It is read with `responsibility_get_pid_responsible_for_pid`, an SPI exported by libSystem since macOS 10.14 with no public header. Matching by name instead would also protect every other App's WebKit helpers.

## Decision

A Process is Protected when its parent PID is Reaper's PID (a child Reaper started, such as `lsof` or `osascript`) or when macOS holds Reaper responsible for it. The reason shown is "it is part of Reaper, which does not end itself".

## Consequences

- Another App's WebKit helpers stay ordinary Own Processes.
- If Apple removes the SPI, the build fails to link, or dyld refuses to launch Reaper on that macOS; it never fails silently. Then fall back to the parent PID check and revisit.
- The responsible PID of a Foreign Process may not be readable; it is then unknown and does not protect anything.
