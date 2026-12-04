# 0003: An opaque Ink window, normal by default

Date: 2026-12-04. Status: accepted.

## Context

v3 (#12) made Reaper a menu bar popover only: no Dock icon, hidden at launch, translucent sidebar material. When the owner first used it, they could not find the app, found the 420 × 560 popover too small, and could not tell what the controls do. The translucent material also changes contrast with the wallpaper, and it was never checked by eye. The owner compared an opaque Ink window (in the style of Videorc's design) with the translucent one and chose the opaque one.

## Decision

- The window is a normal, resizable macOS window shown in the Dock, 480 × 640 by default.
- It paints an opaque solid: Ink `#111113` in dark, porcelain `#fafafa` in light. No vibrancy, no window transparency, no CSS blur.
- The menu bar icon stays. "Menu bar only" becomes an opt-in setting that brings back the popover behavior from #12.
- Opening the window always activates the app, so key presses reach Reaper.

## Consequences

- `macOSPrivateApi` and the `macos-private-api` feature are no longer needed for transparency; drop them unless another feature needs them.
- Reaper looks less like a built-in macOS utility and ignores the system accent colour; colour stays reserved for meaning.
- Contrast no longer depends on the wallpaper, so it can be tested from token values.
- Two window modes to keep working: normal and Menu bar only.
