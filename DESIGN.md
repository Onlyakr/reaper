# Reaper: Design

## Mood

A quiet native utility, not a web page in a window. It should feel like part of macOS: calm, dense, fast. Think Activity Monitor's clarity with Raycast's speed. Color is for meaning only; the one loud color is red, and it means "this ends something".

Build with the `apple-design`, `emil-design-eng` and `shadcn` skills. Add motion with `animate`.

## Window

- One window, 420 × 560 default, min 360 × 420. Translucent sidebar material (Tauri `windowEffects`), overlay title bar with the traffic lights inset.
- v3 menu bar mode: the same content in a popover-sized window under the tray icon, closes on blur.
- Layout top to bottom: tabs (Apps, Ports, Processes), search field, list, action bar that appears when rows are selected.

## Tokens

Defined once as CSS variables in Tailwind v4 `@theme`, with dark values under `prefers-color-scheme: dark`.

| Token                            | Light / Dark                      | Use                              |
| -------------------------------- | --------------------------------- | -------------------------------- |
| `--font-sans`                    | `-apple-system`, SF Pro           | All text                         |
| `--font-mono`                    | `ui-monospace`, SF Mono           | PIDs, ports                      |
| text sizes                       | 11 / 13 / 15 px                   | caption / body (default) / title |
| `--color-bg`                     | transparent over window material  | Window                           |
| `--color-surface`                | `#ffffff99` / `#1e1e1e99`         | Lists, fields                    |
| `--color-fg`, `--color-fg-muted` | system label / secondary label    | Text                             |
| `--color-accent`                 | CSS `AccentColor` (user's accent) | Focus, selection, primary action |
| `--color-danger`                 | `#ff3b30` / `#ff453a`             | Kill, Force Quit, failure        |
| `--color-warning`                | `#ff9500` / `#ff9f0a`             | Needs Elevation                  |
| `--color-border`                 | `#0000001a` / `#ffffff1a`         | Separators                       |
| spacing                          | 4 px grid                         | Row padding 8 × 12               |
| row height                       | 36 px (App rows 40 px with icon)  | Lists                            |
| radius                           | 6 px controls, 10 px panels       |                                  |

## Components

shadcn/ui on Base UI, added through its CLI: Tabs, Input (search), Button, Checkbox, AlertDialog (confirm Kill and Force Quit), Tooltip, Sonner (outcomes), Kbd. Icons: Hugeicons, imported in one icons file. App icons come from the system.

## Rows and states

- **Row**: icon or monogram, name, secondary line (PID, port, user, CPU, memory in mono), action button on hover and focus.
- **Foreign Process**: warning shield icon; the action reads "Kill as admin…".
- **Protected Process**: dimmed, lock icon, no action, tooltip with the reason.
- **Loading**: skeleton rows, only if the load takes over 150 ms.
- **Empty**: one line ("No listening ports"), no illustration.
- **Error**: inline banner above the list with a Retry button.
- **Outcome**: a toast per action; bulk actions get one summary toast.

## Keyboard

`⌘1` to `⌘3` tabs, `⌘F` search, `↑` `↓` move, `Space` select, `⌘⌫` Quit or Kill, `⌥⌘⌫` Force Quit, `⌘R` refresh, `Esc` clear search or close the popover. Every action is reachable without a mouse, with a visible focus ring.

## Motion

Short and functional. A row that ends fades and collapses in 150 ms; tab content cross-fades in 120 ms. No motion on keyboard selection. Respect Reduce Motion.

## Copy

Use the verbs in CONTEXT.md: Quit for Apps, Kill for Processes. Sentence case, no exclamation marks. Errors say what happened and what to do: "Could not kill node (PID 4821): permission denied. Try Kill as admin."

## Brand mark

A left-facing scythe, one color, on a 24 px grid. Files in `design/brand/`; `mark.svg` is the master, every other file derives from it.

| File                                            | Use                                                                                      |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `mark.svg`                                      | In-app, favicon, docs. Uses `currentColor`                                               |
| `app-icon.svg`, `app-icon-1024.png`             | App icon: white mark on the Ink squircle. Source for `tauri icon`                        |
| `menubarTemplate.png`, `menubarTemplate@2x.png` | Menu bar (18 and 36 px). Black on transparent; set as a template image so macOS tints it |
| `lockup.svg`                                    | Mark with the "reaper" wordmark, for README and releases                                 |

- Ink (solid `#111113`, no gradient) is the brand background; Ember red stays for Kill, never behind the mark in the app icon.
- Do not add grips, outlines, gradients or a second color to the mark.
- Regenerate PNGs with `resvg` after editing an SVG.
