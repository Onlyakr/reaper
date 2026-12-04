/** What a key press asks for. DESIGN.md "Keyboard" lists the keys. */
export type KeyCommand =
  | { kind: "tab"; index: 0 | 1 | 2 }
  | { kind: "focusSearch" }
  | { kind: "move"; by: -1 | 1 }
  | { kind: "toggleSelect" }
  | { kind: "end" }
  | { kind: "forceEnd" }
  | { kind: "refresh" }
  | { kind: "escape" }
  | { kind: "help" };

/** Where focus is: a dialog handles its own keys, a text field keeps typing keys. */
export type FocusKind = "dialog" | "text" | "control" | "other";

export interface KeyPress {
  key: string;
  metaKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  focus: FocusKind;
}

const TAB_KEYS: Record<string, 0 | 1 | 2> = { "1": 0, "2": 1, "3": 2 };

export function commandFor(press: KeyPress): KeyCommand | null {
  const { key, metaKey, altKey, ctrlKey, shiftKey, focus } = press;
  if (focus === "dialog" || ctrlKey) return null;
  // `?` is Shift-/ on every layout, so it is matched before Shift chords are dropped.
  if (key === "?" && !metaKey && !altKey) return focus === "text" ? null : { kind: "help" };
  if (shiftKey) return null;
  if (metaKey && !altKey && key === "/") return { kind: "help" };

  if (metaKey) {
    if (key === "Backspace") {
      // In the search field ⌘⌫ deletes the text, as everywhere on macOS.
      if (focus === "text") return null;
      return { kind: altKey ? "forceEnd" : "end" };
    }
    if (altKey) return null;
    const lower = key.toLowerCase();
    if (lower in TAB_KEYS) return { kind: "tab", index: TAB_KEYS[lower] };
    if (lower === "f") return { kind: "focusSearch" };
    if (lower === "r") return { kind: "refresh" };
    return null;
  }

  if (altKey) return null;
  // Arrows stay with a focused control (slider, radio) that uses them itself.
  if (key === "ArrowUp" && focus !== "control") return { kind: "move", by: -1 };
  if (key === "ArrowDown" && focus !== "control") return { kind: "move", by: 1 };
  if (key === "Escape") return { kind: "escape" };
  // A focused button or checkbox presses itself on Space; a text field types it.
  if (key === " " && focus === "other") return { kind: "toggleSelect" };
  return null;
}

/** Classifies the focused element for `commandFor`. */
export function focusKindOf(element: Element | null): FocusKind {
  if (!element) return "other";
  if (element.closest("[role='alertdialog'], [role='dialog']")) return "dialog";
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
  return "other";
}

/** The next active row: steps through `keys` and stops at either end. */
export function moveCursor<K>(keys: readonly K[], active: K | null, by: -1 | 1): K | null {
  if (keys.length === 0) return null;
  const index = active === null ? -1 : keys.indexOf(active);
  if (index === -1) return by === 1 ? keys[0] : keys[keys.length - 1];
  return keys[Math.min(keys.length - 1, Math.max(0, index + by))];
}
