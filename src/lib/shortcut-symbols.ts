/** One key of a shortcut: the symbol on its chip and the word VoiceOver reads. */
export interface ShortcutKey {
  symbol: string;
  name: string;
}

const MODIFIERS: Record<string, ShortcutKey & { order: number }> = {
  ctrl: { symbol: "⌃", name: "Control", order: 0 },
  control: { symbol: "⌃", name: "Control", order: 0 },
  alt: { symbol: "⌥", name: "Option", order: 1 },
  option: { symbol: "⌥", name: "Option", order: 1 },
  shift: { symbol: "⇧", name: "Shift", order: 2 },
  mod: { symbol: "⌘", name: "Command", order: 3 },
  cmd: { symbol: "⌘", name: "Command", order: 3 },
  command: { symbol: "⌘", name: "Command", order: 3 },
  super: { symbol: "⌘", name: "Command", order: 3 },
  meta: { symbol: "⌘", name: "Command", order: 3 },
};

const KEYS: Record<string, ShortcutKey> = {
  backspace: { symbol: "⌫", name: "Delete" },
  delete: { symbol: "⌦", name: "Forward Delete" },
  enter: { symbol: "↩", name: "Return" },
  return: { symbol: "↩", name: "Return" },
  escape: { symbol: "Esc", name: "Escape" },
  esc: { symbol: "Esc", name: "Escape" },
  tab: { symbol: "⇥", name: "Tab" },
  space: { symbol: "Space", name: "Space" },
  arrowup: { symbol: "↑", name: "Up Arrow" },
  up: { symbol: "↑", name: "Up Arrow" },
  arrowdown: { symbol: "↓", name: "Down Arrow" },
  down: { symbol: "↓", name: "Down Arrow" },
  arrowleft: { symbol: "←", name: "Left Arrow" },
  left: { symbol: "←", name: "Left Arrow" },
  arrowright: { symbol: "→", name: "Right Arrow" },
  right: { symbol: "→", name: "Right Arrow" },
  comma: { symbol: ",", name: "Comma" },
  period: { symbol: ".", name: "Period" },
  slash: { symbol: "/", name: "Slash" },
};

const SYMBOL_NAMES: Record<string, string> = Object.fromEntries(
  [...Object.values(MODIFIERS), ...Object.values(KEYS)].map((key) => [key.symbol, key.name]),
);

function mainKey(part: string): ShortcutKey {
  const known = KEYS[part.toLowerCase()];
  if (known) return known;
  const symbol = part.replace(/^(Key|Digit)(?=.)/, "");
  const upper = symbol.length === 1 ? symbol.toUpperCase() : symbol;
  return { symbol: upper, name: SYMBOL_NAMES[upper] ?? upper };
}

/**
 * The keys of a shortcut in macOS order (⌃⌥⇧⌘, then the key). Takes "mod+shift+k", an accelerator
 * as Rust stores it ("alt+super+KeyK"), or symbols as they are (["⌘", "⌫"]).
 */
export function shortcutKeys(shortcut: string | readonly string[]): ShortcutKey[] {
  if (typeof shortcut !== "string") {
    return shortcut.map((symbol) => ({ symbol, name: SYMBOL_NAMES[symbol] ?? symbol }));
  }
  const parts = shortcut === "+" ? ["+"] : shortcut.split("+").filter((part) => part !== "");
  const modifiers = parts
    .map((part) => MODIFIERS[part.toLowerCase()])
    .filter((key) => key !== undefined)
    .sort((a, b) => a.order - b.order)
    .map(({ symbol, name }) => ({ symbol, name }));
  const keys = parts.filter((part) => MODIFIERS[part.toLowerCase()] === undefined).map(mainKey);
  return [...modifiers, ...keys];
}
