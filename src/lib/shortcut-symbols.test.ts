import { describe, expect, test } from "vite-plus/test";

import { shortcutKeys } from "./shortcut-symbols";

const symbols = (shortcut: string | readonly string[]) =>
  shortcutKeys(shortcut).map((key) => key.symbol);

describe("shortcutKeys", () => {
  test("puts modifiers in macOS order whatever the input order", () => {
    expect(symbols("mod+shift+k")).toEqual(["⇧", "⌘", "K"]);
    expect(symbols("shift+control+alt+super+Digit1")).toEqual(["⌃", "⌥", "⇧", "⌘", "1"]);
  });

  test("reads the accelerator Rust stores", () => {
    expect(symbols("alt+super+KeyK")).toEqual(["⌥", "⌘", "K"]);
  });

  test("names keys for VoiceOver", () => {
    expect(shortcutKeys("mod+backspace").map((key) => key.name)).toEqual(["Command", "Delete"]);
  });

  test("keeps symbols given as they are", () => {
    expect(shortcutKeys(["⌘", "⌫"])).toEqual([
      { symbol: "⌘", name: "Command" },
      { symbol: "⌫", name: "Delete" },
    ]);
  });

  test("reads arrows, comma and a lone question mark", () => {
    expect(symbols("up")).toEqual(["↑"]);
    expect(symbols("mod+Comma")).toEqual(["⌘", ","]);
    expect(symbols("?")).toEqual(["?"]);
  });
});
