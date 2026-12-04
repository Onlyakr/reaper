/** What a key press asks for. DESIGN.md "Keyboard" lists the keys. */
export type KeyCommand =
  | { kind: "tab"; index: 0 | 1 | 2 }
  | { kind: "focusSearch" }
  | { kind: "move"; by: -1 | 1 }
  | { kind: "toggleSelect" }
  | { kind: "selectAll" }
  | { kind: "end" }
  | { kind: "forceEnd" }
  | { kind: "moreActions" }
  | { kind: "copyPid" }
  | { kind: "refresh" }
  | { kind: "escape" }
  | { kind: "help" }
  | { kind: "settings" }
  | { kind: "palette" };

/**
 * Where focus is: a dialog handles its own keys, a text field keeps typing keys, a control keeps
 * the keys it uses itself, and a row takes the row keys (Return, →, ⌘C).
 */
export type FocusKind = "dialog" | "text" | "control" | "row" | "other";

export interface KeyPress {
  key: string;
  metaKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  focus: FocusKind;
  /** Text is selected on the page, so ⌘C copies it instead of the PID. */
  textSelected?: boolean;
}

const TAB_KEYS: Record<string, 0 | 1 | 2> = { "1": 0, "2": 1, "3": 2 };

export function commandFor(press: KeyPress): KeyCommand | null {
  const { key, metaKey, altKey, ctrlKey, shiftKey, focus } = press;
  if (focus === "dialog" || ctrlKey) return null;
  const typing = focus === "text";
  // `?` is Shift-/ on every layout, so it is matched before Shift chords are dropped.
  if (key === "?" && !metaKey && !altKey) return typing ? null : { kind: "help" };
  if (shiftKey) return null;

  if (metaKey) {
    if (key === "Backspace") {
      // In the search field ⌘⌫ deletes the text, as everywhere on macOS.
      if (typing) return null;
      return { kind: altKey ? "forceEnd" : "end" };
    }
    if (altKey) return null;
    const lower = key.toLowerCase();
    if (lower in TAB_KEYS) return { kind: "tab", index: TAB_KEYS[lower] };
    if (lower === "/") return { kind: "help" };
    if (lower === ",") return { kind: "settings" };
    if (lower === "k") return { kind: "palette" };
    if (lower === "f") return { kind: "focusSearch" };
    if (lower === "r") return { kind: "refresh" };
    // In a field these keep their text meaning: select all, copy.
    if (lower === "a") return typing ? null : { kind: "selectAll" };
    if (lower === "c") return focus === "row" && !press.textSelected ? { kind: "copyPid" } : null;
    if (lower === ".") return typing ? null : { kind: "moreActions" };
    return null;
  }

  if (altKey) return null;
  // Arrows stay with a focused control (slider, radio) that uses them itself.
  if (key === "ArrowUp" && focus !== "control") return { kind: "move", by: -1 };
  if (key === "ArrowDown" && focus !== "control") return { kind: "move", by: 1 };
  if (key === "Escape") return { kind: "escape" };
  if (key === "/") return typing ? null : { kind: "focusSearch" };
  // A focused button presses itself on Return and Space; a text field types them. Return on a row
  // only opens its actions menu (main action first and highlighted), so one stray Return never ends
  // anything; a second Return runs it.
  if (focus === "row" && (key === "Enter" || key === "ArrowRight")) return { kind: "moreActions" };
  if (key === " " && (focus === "row" || focus === "other")) return { kind: "toggleSelect" };
  return null;
}

/**
 * What hides the tabs: Settings, or the Welcome. Settings takes Esc (back to the list) and ⌘1-3
 * (back to that tab); the Welcome takes no app keys, so first run is never skipped by accident.
 */
export type Cover = "settings" | "welcome" | null;

export function commandUnderCover(command: KeyCommand, cover: Cover): KeyCommand | null {
  if (cover === null) return command;
  if (cover === "settings" && (command.kind === "escape" || command.kind === "tab")) return command;
  return null;
}

/** Classifies the focused element for `commandFor`. */
export function focusKindOf(element: Element | null): FocusKind {
  if (!element) return "other";
  // An open menu or listbox moves through its own items with the arrows and closes on Esc, and a
  // control marked `data-own-keys` (the shortcut recorder while it listens) takes every key.
  if (
    element.closest(
      "[role='alertdialog'], [role='dialog'], [role='menu'], [role='listbox'], [data-own-keys]",
    )
  ) {
    return "dialog";
  }
  if (element instanceof HTMLTextAreaElement) return "text";
  if (element instanceof HTMLInputElement) {
    return ["checkbox", "radio", "button", "submit", "range"].includes(element.type)
      ? "control"
      : "text";
  }
  if (element instanceof HTMLElement && element.isContentEditable) return "text";
  if (
    element.closest(
      "button, a[href], [role='checkbox'], [role='radio'], [role='switch'], [role='slider'], [role='tab']",
    )
  ) {
    return "control";
  }
  if (element.matches("[data-row]")) return "row";
  return "other";
}

/** The next active row: steps through `keys` and stops at either end. */
export function moveCursor<K>(keys: readonly K[], active: K | null, by: -1 | 1): K | null {
  if (keys.length === 0) return null;
  const index = active === null ? -1 : keys.indexOf(active);
  if (index === -1) return by === 1 ? keys[0] : keys[keys.length - 1];
  return keys[Math.min(keys.length - 1, Math.max(0, index + by))];
}

/**
 * The active row once the list changed: the same row if it is still there, else the next row
 * that is (so focus moves on after a row ends), else the one before it.
 */
export function cursorAfterChange<K>(
  previous: readonly K[],
  next: readonly K[],
  active: K | null,
): K | null {
  if (active === null || next.includes(active)) return active;
  const index = previous.indexOf(active);
  if (index === -1) return next[0] ?? null;
  const kept = new Set(next);
  const after = previous.slice(index + 1).find((key) => kept.has(key));
  if (after !== undefined) return after;
  const before = previous
    .slice(0, index)
    .reverse()
    .find((key) => kept.has(key));
  return before ?? next[0] ?? null;
}

export function sameKeys<K>(a: readonly K[], b: readonly K[]): boolean {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

/** What one Esc does in a tab, in order: clear the search text, leave the search, clear the selection. */
export type EscapeStep = "clearSearch" | "leaveSearch" | "clearSelection" | "idle";

export function escapeStep({
  query,
  inSearch,
  selected,
}: {
  query: string;
  /** Focus is in the tab's search field. */
  inSearch: boolean;
  selected: number;
}): EscapeStep {
  if (query !== "") return "clearSearch";
  // An empty field gives focus back to the list, so ↑ ↓ and Return work at once.
  if (inSearch) return "leaveSearch";
  if (selected > 0) return "clearSelection";
  return "idle";
}
