/** The parts of a `KeyboardEvent` a shortcut is made of. */
export interface KeyPress {
  code: string;
  metaKey: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
}

export type Captured =
  /** Only modifiers so far: keep listening. */
  | { kind: "pending"; label: string }
  | { kind: "cancel" }
  | { kind: "invalid"; label: string; reason: string }
  /** `accelerator` is the text Rust parses, e.g. "alt+super+KeyK". */
  | { kind: "shortcut"; accelerator: string; label: string };

const MODIFIER_CODES = new Set([
  "MetaLeft",
  "MetaRight",
  "AltLeft",
  "AltRight",
  "ControlLeft",
  "ControlRight",
  "ShiftLeft",
  "ShiftRight",
  "CapsLock",
  "Fn",
]);

const KEY_SYMBOLS: Record<string, string> = {
  Space: "Space",
  Enter: "↩",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Semicolon: ";",
  Quote: "'",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Backquote: "`",
  Minus: "-",
  Equal: "=",
};

/** Keys global-hotkey can register on macOS, besides letters, digits and F1 to F24. */
const NAMED_KEYS = new Set([
  ...Object.keys(KEY_SYMBOLS),
  "Backspace",
  "Tab",
  "Delete",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

function isSupportedKey(code: string): boolean {
  return /^(Key[A-Z]|Digit[0-9]|F([1-9]|1[0-9]|2[0-4]))$/.test(code) || NAMED_KEYS.has(code);
}

function keyLabel(code: string): string {
  return KEY_SYMBOLS[code] ?? code.replace(/^(Key|Digit)/, "");
}

/** Modifiers as macOS menus write them: ⌃⌥⇧⌘. */
function modifierLabel(press: KeyPress): string {
  return (
    (press.ctrlKey ? "⌃" : "") +
    (press.altKey ? "⌥" : "") +
    (press.shiftKey ? "⇧" : "") +
    (press.metaKey ? "⌘" : "")
  );
}

/** Turns one keydown into a shortcut, mirroring `parse` and `label` in src-tauri/src/shortcut.rs. */
export function captureShortcut(press: KeyPress): Captured {
  const modifiers = modifierLabel(press);
  if (MODIFIER_CODES.has(press.code)) return { kind: "pending", label: modifiers };
  if (press.code === "Escape" && modifiers === "") return { kind: "cancel" };

  const label = modifiers + keyLabel(press.code);
  if (!isSupportedKey(press.code)) {
    return { kind: "invalid", label, reason: "This key cannot be a shortcut" };
  }
  if (!press.metaKey && !press.altKey && !press.ctrlKey) {
    return { kind: "invalid", label, reason: "Add ⌘, ⌥ or ⌃" };
  }
  const parts = [
    press.shiftKey && "shift",
    press.ctrlKey && "control",
    press.altKey && "alt",
    press.metaKey && "super",
    press.code,
  ].filter((part): part is string => typeof part === "string");
  return { kind: "shortcut", accelerator: parts.join("+"), label };
}
