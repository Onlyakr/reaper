# 0001: Tauri 2 with native AppKit calls

Date: 2026-12-03. Status: accepted.

## Context

Reaper is a small macOS-only tool. The owner knows React and is new to desktop work. It must list running Apps with icons and Quit them, which AppleScript can do only with an Automation permission prompt per target App, without icons, and slowly.

## Decision

- Tauri 2 with a React UI, not Electron: the app is a few MB instead of ~100 MB and idles at a fraction of the memory, which matters for a tool that stays open. macOS-only means Tauri's per-OS WebView differences do not apply.
- Apps through AppKit (`NSWorkspace`, `NSRunningApplication`) from Rust via `objc2-app-kit`, not AppleScript: no permission prompts, icons included, Force Quit available.

## Consequences

- Some Rust to write and maintain; the owner learns it along the way.
- SwiftUI would be more native, but would need a new language for the UI too.
