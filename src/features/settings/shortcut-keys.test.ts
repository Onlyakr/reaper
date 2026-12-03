import { describe, expect, test } from "vite-plus/test";

import { captureShortcut, type KeyPress } from "./shortcut-keys";

const press = (code: string, mods: Partial<KeyPress> = {}): KeyPress => ({
  code,
  metaKey: false,
  altKey: false,
  ctrlKey: false,
  shiftKey: false,
  ...mods,
});

describe("captureShortcut", () => {
  test("captures option command K as Rust writes it", () => {
    expect(captureShortcut(press("KeyK", { altKey: true, metaKey: true }))).toEqual({
      kind: "shortcut",
      accelerator: "alt+super+KeyK",
      label: "⌥⌘K",
    });
  });

  test("orders modifiers as macOS menus do", () => {
    const all = { ctrlKey: true, altKey: true, shiftKey: true, metaKey: true };
    expect(captureShortcut(press("Digit1", all))).toEqual({
      kind: "shortcut",
      accelerator: "shift+control+alt+super+Digit1",
      label: "⌃⌥⇧⌘1",
    });
  });

  test("keeps listening while only modifiers are down", () => {
    expect(captureShortcut(press("MetaLeft", { metaKey: true }))).toEqual({
      kind: "pending",
      label: "⌘",
    });
  });

  test("escape alone cancels", () => {
    expect(captureShortcut(press("Escape"))).toEqual({ kind: "cancel" });
  });

  test("refuses a key without command, option or control", () => {
    expect(captureShortcut(press("KeyK"))).toMatchObject({ kind: "invalid", label: "K" });
    expect(captureShortcut(press("KeyK", { shiftKey: true }))).toMatchObject({
      kind: "invalid",
      label: "⇧K",
    });
  });

  test("refuses keys the global shortcut cannot register", () => {
    expect(captureShortcut(press("IntlYen", { metaKey: true }))).toMatchObject({
      kind: "invalid",
    });
  });

  test("labels punctuation and space", () => {
    expect(captureShortcut(press("Space", { ctrlKey: true }))).toMatchObject({ label: "⌃Space" });
    expect(captureShortcut(press("Comma", { metaKey: true }))).toMatchObject({ label: "⌘," });
  });
});
