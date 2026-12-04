# Reaper: Design

## Mood

A calm, dark desktop tool that anyone can use on first sight. Clear at a glance, fast from the keyboard, with a chrome-black finish. The UI is monochrome; colour is for meaning only. The one loud colour is red, and it means "this ends something".

Two rules sit above everything else:

1. **Say what things are.** Every screen says what it is for in one plain sentence, every action is a visible labelled button, and every status is a word, not only a colour. Nothing important hides behind hover.
2. **Accessible by default.** Everything works with the keyboard and VoiceOver, text meets WCAG AA contrast, and Reaper follows the macOS accessibility settings.

## Window

ADR 0003 records why the window is opaque and normal by default.

- **A normal window**, shown in the Dock and the app switcher. 480 × 640 default, min 420 × 520, resizable. Overlay title bar with the traffic lights inset in the 48 px header row; the header is the drag region.
- **Opaque Ink.** The window paints a solid colour: Ink `#111113` in dark, porcelain `#fafafa` in light. No vibrancy, no transparency, no CSS blur.
- **Menu bar icon** (the scythe, a template image) is always there: click opens or focuses the window; its menu has Open Reaper, Settings…, Check for Updates…, Quit Reaper. The app menu also has Check for Updates… after About Reaper.
- **Menu bar only mode** is an opt-in setting ("Show Reaper in the menu bar only"): no Dock icon, and the window opens under the tray icon as a popover that hides on blur.
- **⌥⌘K** opens Reaper and gives it keyboard focus in either mode; pressing it again hides it.
- Opening the window always activates Reaper, so the next key press goes to Reaper, never to the App behind it.

Layout top to bottom:

1. **Header** (48 px): traffic lights, the tabs (icon and name: Apps, Ports, Processes), then Help (`?`) and Settings (gear) buttons.
2. **Tab intro**: the tab's name with a count ("Apps · 8 open") and one short sentence saying what the tab is for or what its main action does. The sentence block is always two lines tall (clamped at two), so every tab's intro has the same height.
3. **Search row** (30 px): the search field with its `/` chip (⌘F works too), which turns into a small Clear search button (tooltip with `Esc`) in the same slot while there is text; WebKit's own clear button is hidden, then the tab's own controls on the same line (Processes: the sort control; Ports and Processes: Refresh).
4. **List**, with a stable scrollbar gutter.
5. **Action bar**, shown while rows are selected: "2 selected", Clear (labelled, with its Esc keycap), a More (⋯) menu for the rarer bulk actions with their risk text (Force Quit, Quit all except selected), and one primary LED button ("Quit 2 Apps", "Kill 3 Processes"). The count is said only here. No bare red text buttons.
6. **Status bar** (36 px, no rule above it): what the keyboard can do now ("↑ ↓ to move · Space to select", shown whole or not at all, when the key hints leave room) and three key hints: Search `/`, Actions `↩`, Commands `⌘K`. It is the same on every tab and never repeats the selected count. Help has its own header button.

Header, intro, search row, list and status bar start at the same positions on all three tabs; switching tabs moves nothing (a static test in `src/features/list/tab-frame.test.ts` checks the shared frame).

## Layout and hierarchy

Hierarchy comes from space and type, not from lines and boxes. Colours and text tiers stay as in Tokens.

**Boxes and lines**

- Separate sections with space, never with a line or a card.
- A hairline only separates items inside one group: rows of one list, settings of one Settings section. No hairline above the first item or below the last.
- No box inside a box. A filled or outlined box is only for the one thing that matters most on a screen: the action bar while rows are selected, an error banner, the safety promise on Welcome step 1, the "try ⌥⌘K" line on Welcome step 2. Floating surfaces (dialogs, menus, toasts, tooltips) are boxes by nature; nothing inside them is boxed again.
- Headers and footers of dialogs, the status bar and the Welcome footer have no rule and no fill of their own.

**Type scale** (Default / Large; one step of space between each level)

| Level         | Token          | Size       | Weight and colour   | Where                                          |
| ------------- | -------------- | ---------- | ------------------- | ---------------------------------------------- |
| Welcome       | `text-welcome` | 22 / 24 px | Semibold, `fg`      | Welcome step titles                            |
| Screen title  | `text-heading` | 18 / 20 px | Semibold, `fg`      | Tab intro, Settings, Help                      |
| Dialog title  | `text-title`   | 16 / 18 px | Semibold, `fg`      | Confirm dialogs; also the port number in a row |
| Section title | `text-body`    | 14 / 16 px | Semibold, `fg`      | Settings sections, Help sections               |
| Body          | `text-body`    | 14 / 16 px | Regular or medium   | Names (`fg`, medium), sentences (`fg-muted`)   |
| Meta          | `text-caption` | 12 / 13 px | Regular, `fg-muted` | Secondary line of a row, hints, status bar     |

Section titles are sentence case, never uppercase or letter-spaced.

**Spacing steps** (4 px grid)

| Step  | Between                                                                                                        |
| ----- | -------------------------------------------------------------------------------------------------------------- |
| 4 px  | A line and its meta line: row name and secondary line, setting label and hint, tab title and sentence          |
| 8 px  | A section title and its content; buttons in a bar; search and sort; a Welcome title and its sentence           |
| 12 px | Padding above and below each setting, between its hairlines                                                    |
| 16 px | Side gutter; tab intro to search; search to list; plain list items in Help and Welcome (20 px: dialog padding) |
| 24 px | A confirm's text to its buttons                                                                                |
| 32 px | Sections: Settings sections, Help sections, Welcome hero to the tab list to the safety promise                 |

**Copy under a title**: one short sentence at most. Keep the sentences that say what a tab is for or what a risky action does; cut the rest.

- **Shortcut chips**: one keycap per key, 4 px apart, 20 px tall, never wrapped across lines (`ShortcutKeys`).
- **Keycaps in a sentence** (`ShortcutKeys inline`): sized from the text, 1.25em tall and centred on the line, so they fit inside the line box and a wrapped line does not crowd the next.
- **Leading**: body and caption text lead at about 1.5 (14/21, 12/18; Large 16/24, 13/20), so paragraphs in Welcome, tab intros, Help and dialogs read easily. Names in rows stay tight.
- **Tracking**: body and smaller text use the system font's own tracking; the screen title (18 px) is -0.01em and the Welcome title (22 px) -0.02em. Numbers (PIDs, ports, CPU, memory) are tabular.

## Tokens

Defined once as CSS variables in Tailwind v4 `@theme`, with light values under `prefers-color-scheme: light`. Dark is the reference; light is the same structure with the light column.

| Token               | Dark / Light                                        | Use                                        |
| ------------------- | --------------------------------------------------- | ------------------------------------------ |
| `--font-sans`       | `-apple-system`, SF Pro                             | All text                                   |
| `--font-mono`       | `ui-monospace`, SF Mono                             | PIDs, ports, numbers                       |
| text sizes          | 12 / 14 / 16 / 18 / 22 px                           | caption / body / title / heading / welcome |
| `--color-bg`        | `#111113` / `#fafafa`                               | Window (opaque)                            |
| `--color-raised`    | white 5% / black 4% over bg                         | Wells: search field, the one emphasis box  |
| `--color-fg`        | `#f5f5f5` / `#0f0f0f`                               | Primary text: names, titles                |
| `--color-fg-muted`  | `#a8a8a8` / `#565656`                               | Secondary: descriptions, PIDs, metadata    |
| `--color-fg-subtle` | `#8a8a8a` / `#6b6b6b`                               | Hints and disabled only, never a fact      |
| `--color-hover`     | white 7% / black 5%                                 | Row and control hover                      |
| `--color-danger`    | `#ff453a` / `#ff3b30`                               | Kill, Force Quit, failure                  |
| `--color-warning`   | `#ff9f0a` / `#c76a00`                               | Needs Elevation                            |
| `--color-success`   | `#30d158` / `#1f9d45`                               | Status dot: running, In front              |
| `--color-border`    | white 11% / black 12%                               | Hairlines, always 1 px                     |
| `--color-ring`      | `#e5e5e5` / `#111113`                               | Keyboard focus ring, 2 px                  |
| spacing             | 4 px grid, 16 px side gutter                        |                                            |
| row height          | 56 px (icon 30 px)                                  | Every list                                 |
| control height      | 30 px (compact 26 px inside rows)                   | Buttons, fields, tabs                      |
| radius              | 7 px controls, 10 px cards and menus, 12 px dialogs |                                            |

Contrast is a test, not a guess: a Vitest test computes the ratios from the token values and fails if `fg` or `fg-muted` falls under 4.5:1 or `fg-subtle` under 3:1 on `bg`, in both themes. No text under 12 px.

## Materials

The controls you touch have a little shine; nothing else does. Defined once as utilities in `src/index.css` and used only through the shadcn primitives, never on a screen directly.

| Utility        | For                                                                                         | Look                                                               |
| -------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `chrome-plate` | The selected tab, a selected row, secondary buttons                                         | White 14% to 4% gradient, a 1 px light top line and a hairline rim |
| `chrome-fill`  | The primary button (Get started, Save)                                                      | Silver in dark, graphite in light, dark ink text                   |
| `chrome-led`   | The button that ends things (Kill, Force Quit, Quit N Apps in a confirm and the action bar) | Metallic red, white label at 4.5:1, a soft red glow                |
| `keycap`       | Shortcut chips (`Kbd`)                                                                      | A small glass key: light top edge, dark bottom edge                |

Panels, rows, menus, dialogs and toasts stay flat. Increase Contrast gives every material a solid 1 px edge.

## Components

shadcn/ui on Base UI, added through its CLI: Tabs, Input, Button, Checkbox, AlertDialog, DropdownMenu (the row's More menu), Tooltip, Sonner, Kbd, Switch, Slider, Command (cmdk, for the ⌘K palette). Icons: Hugeicons, imported in one icons file. App icons come from the system.

- Shortcuts are printed only through one `ShortcutKeys` component that draws `Kbd` chips, so a shortcut looks the same everywhere.
- Tooltips: the first opens after 350 ms with a short fade and scale from 0.96 (120 ms ease-out). For 500 ms after a tooltip was shown, moving to the next control shows its tooltip at once, with no delay and no motion. Set once in the shared `TooltipProvider`; Reduce Motion drops the motion, the delay stays. Every icon-only control (Help, Settings, More, Clear selection, Close, Back, a row's checkbox) and every row button has one that names it and shows its shortcut (Quit `⌘⌫`, Actions `↩`). Every status chip has one that explains the word ("Needs admin password: Another user runs it. macOS will ask for your password; Reaper never sees it."), from the same text Help shows. A tooltip is never the only place a fact lives.

## Rows and states

- **Row** (56 px): icon or monogram, name, a secondary line (status chip, then PID, port, user, CPU or memory in mono), then the actions, **always visible**: the main action as a labelled compact button (Quit, Kill, Kill as admin…) and a More button (⋯) whose menu lists the main action first, then the rarer ones (Force Quit, Copy PID). Risky actions in More say what happens ("Closes it at once. Unsaved work is lost.").
- **Status chips**: a word with a small dot: In front, Hidden (Apps); Yours, Needs admin password, Protected (Ports and Processes). The colour is on the dot only, never on the word.
- **Foreign Process**: chip "Needs admin password"; the action reads "Kill as admin…".
- **Protected Process**: dimmed, lock icon, chip "Protected", no action; its tooltip and VoiceOver label give the reason ("launchd: macOS needs it to run").
- **Loading**: skeleton rows, only if the load takes over 150 ms.
- **Empty**: one sentence that also says what would show here ("Nothing is listening on a port. Start a dev server and it shows up here."), no illustration.
- **Error**: an inline banner above the list that says what happened, with a Retry button.
- **Outcome**: a toast when the result is not already visible (a failure, a refusal, a bulk summary). A row that disappears is its own confirmation, so a single successful Quit or Kill does not toast.

## Help and first run

- **Welcome** (onboarding): shown once on first launch, two steps. Step 1: what Reaper is, one plain item per tab with a real-life sentence, how to open Reaper (the menu bar scythe, ⌥⌘K), and the safety promise as the one box. Step 2: Open at login, Menu bar only, Sound effects, Check for updates automatically, and a "try ⌥⌘K" hint. Done is remembered in Settings; Help can show it again.
- **Help** (`?` button, or `?` / ⌘/ key): a sheet built for scanning: three short titled sections (Tabs, Status words with every chip, Keyboard) separated by space. The shortcut table is a plain two-column list of keycaps and a few words each, with no boxes.

## Accessibility

- **Keyboard**: every action works without a mouse; a visible 2 px focus ring; focus order follows the layout; dialogs trap focus and return it. Rows take real focus (one row in the Tab order, `↑` `↓` move it), so VoiceOver reads each row; when a row or its button goes away, focus moves to the next row, never to nowhere.
- **VoiceOver**: every control has an accessible name that includes its target ("Quit Notes", "Kill node, PID 4821"); lists are lists; tabs are tabs; status chips are read as text; a row reads its facts in screen order and a Protected row adds its reason as a description; outcomes are announced through one polite live region (`announce()`), toasts through Sonner's.
- **macOS settings**: Reduce Motion turns motion off; Increase Contrast strengthens hairlines, text tiers and material edges; Reduce Transparency changes nothing because the window is already opaque.
- **Text size**: Settings offers Default and Large (body 14 px or 16 px, every type size scales with it; rows, controls and spacing keep their size). Every screen must fit 420 px wide at Large. When a row runs short of room, its secondary line gives way in this order: the address or user goes first, then "Needs admin password" reads "Admin"; the PID always shows whole and only the name gets an ellipsis. In a narrow list (about 460 px at Default, 520 px at Large) "Kill as admin…" reads "Kill…" (its tooltip and VoiceOver name keep "Kill as admin") and the Processes sort becomes one button with a menu, so the search keeps room to type. Set as `data-text-size` on the root, which redefines the type tokens.
- **Hit areas**: at least 28 × 28 px for every control, even compact ones. The root stays at 16 px, so 1 rem is 16 px and the spacing grid is exact.
- **Never colour alone**: every status has a word or an icon.

## Keyboard

One key handler, one key-to-command map (`src/features/keyboard/keymap.ts`, with tests). Typing keys stay with a focused text field; an open dialog, menu or listbox keeps every key.

| Action                   | Keys                                                                                                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open Reaper from any App | `⌥⌘K` (set in Settings)                                                                                                                                                      |
| Commands (palette)       | `⌘K`                                                                                                                                                                         |
| Search                   | `/` (when not typing) or `⌘F`; the field shows `/`                                                                                                                           |
| Tabs                     | `⌘1` to `⌘3`                                                                                                                                                                 |
| Move between rows        | `↑` `↓`                                                                                                                                                                      |
| Row actions menu         | `Return`, `⌘.` or `→`: opens the row's menu with the main action highlighted; a second `Return` runs it                                                                      |
| Main action at once      | `⌘⌫`: Quit, Kill or Kill as admin…; Kill still confirms. With rows selected, it acts on the selection                                                                        |
| Force Quit               | `⌥⌘⌫`                                                                                                                                                                        |
| Select, select all       | `Space`, `⌘A`                                                                                                                                                                |
| Copy the row's PID       | `⌘C` on a row (copies text instead when text is selected)                                                                                                                    |
| Refresh                  | `⌘R`                                                                                                                                                                         |
| Help                     | `?` or `⌘/`                                                                                                                                                                  |
| Settings                 | `⌘,`                                                                                                                                                                         |
| Esc                      | Closes Commands; in the search, clears the text, then gives focus back to the list (the active row); then clears the selection; then hides the popover in Menu bar only mode |

Return on a row never ends anything by itself: one stray Return only opens the menu. In a confirm, focus starts on Cancel and Return presses the focused button.

**Commands (⌘K)**: a dialog surface near the top of the window with one search field and results grouped by space under small headings: Apps, Listening Ports, Processes, Commands (Settings, Help, Refresh, Text size, Sound effects, Menu bar only, Check for Updates…, Show welcome). Ranking: exact port, exact PID, name prefix, name contains, then a port or PID that contains the query; a group with a better best match moves up, so `3000` shows the Process on port 3000 first. Return runs the result's main action through the same paths as the row (Force Quit, Kill and Kill as admin confirm first); `⌘.` lists its other actions, Esc steps back. The selected result has the row hover fill; a footer line says what Return, `⌘.` and Esc do. A combobox over a listbox for VoiceOver; focus returns to where it was.

## Motion

Short and functional, 100 to 150 ms ease-out. Rows highlight instantly. No motion on keyboard selection. Reduce Motion turns every one of these off (a CSS net in `src/index.css`; JavaScript motion checks the setting itself).

| Moment                       | Motion                                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| A row ends                   | Fades and collapses, 150 ms                                                                                                             |
| Tab switch                   | The new tab's content fades in, 120 ms, opacity only (no layout shift). A switch that comes within 120 ms of the last one shows at once |
| Rows get selected            | The action bar slides up 8 px and fades in, 150 ms; it reverses when the selection clears and can be caught mid-way                     |
| A material button is pressed | Scales to 0.97 (default, secondary, end, warning). Flat buttons keep a 1 px nudge; rows and menu items do not scale                     |
| A floating surface opens     | Fades and scales from 0.98                                                                                                              |

## Sound

Off by default; the "Sound effects" switch in Settings and on Welcome step 2 turns it on. Short procedural Web Audio recipes from React Bits (no audio files, no network), at a quiet volume, all through one `playSound(name)` that does nothing while the switch is off or the window is hidden.

| Moment                                   | Sound   |
| ---------------------------------------- | ------- |
| A Quit or Kill ended                     | Dusk    |
| A Quit or Kill failed or was refused     | Shrug   |
| A confirm opens                          | Popover |
| A row checkbox toggles                   | Check   |
| A bulk run is done (one sound, not each) | Settle  |
| Right before the admin password dialog   | Nudge   |

No sound on tab switch, hover, keyboard moves or number changes. Sounds are not motion, so Reduce Motion leaves them on.

## Copy

Use the verbs in CONTEXT.md: Quit for Apps, Kill for Processes. Sentence case, no exclamation marks, plain words a non-developer understands; a technical word (port, PID, SIGKILL) gets a plain explanation next to it the first time it appears on a screen. Errors say what happened and what to do: "Could not kill node (PID 4821): permission denied. Try Kill as admin." UI language is English.

## Brand mark

A left-facing scythe, one color, on a 24 px grid. Files in `design/brand/`; `mark.svg` is the master, every other file derives from it.

| File                                            | Use                                                                                      |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `mark.svg`                                      | In-app (Welcome, Help), favicon, docs. Uses `currentColor`                               |
| `app-icon.svg`, `app-icon-1024.png`             | App icon: white mark on the Ink squircle. Source for `tauri icon`                        |
| `menubarTemplate.png`, `menubarTemplate@2x.png` | Menu bar (18 and 36 px). Black on transparent; set as a template image so macOS tints it |
| `lockup.svg`                                    | Mark with the "reaper" wordmark, for README and releases                                 |

- Ink (solid `#111113`, no gradient) is the brand background and the window colour; Ember red stays for ending things, never behind the mark in the app icon.
- Do not add grips, outlines, gradients or a second color to the mark.
- Regenerate PNGs with `resvg` after editing an SVG.
