import { describe, expect, test } from "vite-plus/test";

import {
  commandFor,
  commandUnderCover,
  cursorAfterChange,
  escapeStep,
  moveCursor,
  sameKeys,
  type KeyPress,
} from "./keymap";

function press(key: string, extra: Partial<KeyPress> = {}): KeyPress {
  return {
    key,
    metaKey: false,
    altKey: false,
    ctrlKey: false,
    shiftKey: false,
    focus: "other",
    ...extra,
  };
}

const cmd = { metaKey: true };

describe("commandFor", () => {
  test("⌘1 to ⌘3 switch tabs, even from the search field", () => {
    expect(commandFor(press("1", cmd))).toEqual({ kind: "tab", index: 0 });
    expect(commandFor(press("3", { ...cmd, focus: "text" }))).toEqual({ kind: "tab", index: 2 });
    expect(commandFor(press("4", cmd))).toBeNull();
  });

  test("no plain key ends anything: only ⌘⌫ and ⌥⌘⌫ do", () => {
    const keys = ["Enter", " ", "Backspace", "Delete", "ArrowRight", "k", "q"];
    const focuses = ["row", "other", "control", "text"] as const;
    const ending = keys.flatMap((key) =>
      focuses
        .map((focus) => commandFor(press(key, { focus })))
        .filter((command) => command?.kind === "end" || command?.kind === "forceEnd"),
    );
    expect(ending).toEqual([]);
  });

  test("⌘F focuses search and ⌘R refreshes", () => {
    expect(commandFor(press("f", cmd))).toEqual({ kind: "focusSearch" });
    expect(commandFor(press("r", { ...cmd, focus: "text" }))).toEqual({ kind: "refresh" });
  });

  test("arrows move the active row", () => {
    expect(commandFor(press("ArrowUp"))).toEqual({ kind: "move", by: -1 });
    expect(commandFor(press("ArrowDown", { focus: "text" }))).toEqual({ kind: "move", by: 1 });
    expect(commandFor(press("ArrowDown", { focus: "control" }))).toBeNull();
  });

  test("Space selects only when no control or field would use it", () => {
    expect(commandFor(press(" "))).toEqual({ kind: "toggleSelect" });
    expect(commandFor(press(" ", { focus: "row" }))).toEqual({ kind: "toggleSelect" });
    expect(commandFor(press(" ", { focus: "text" }))).toBeNull();
    expect(commandFor(press(" ", { focus: "control" }))).toBeNull();
  });

  test("⌘⌫ ends and ⌥⌘⌫ force ends", () => {
    expect(commandFor(press("Backspace", cmd))).toEqual({ kind: "end" });
    expect(commandFor(press("Backspace", { ...cmd, altKey: true }))).toEqual({
      kind: "forceEnd",
    });
    expect(commandFor(press("Backspace", { ...cmd, focus: "control" }))).toEqual({ kind: "end" });
  });

  test("⌘⌫ in the search field deletes text instead of ending", () => {
    expect(commandFor(press("Backspace", { ...cmd, focus: "text" }))).toBeNull();
  });

  test("plain Backspace never ends anything", () => {
    expect(commandFor(press("Backspace"))).toBeNull();
  });

  test("Esc is a command everywhere outside dialogs", () => {
    expect(commandFor(press("Escape", { focus: "text" }))).toEqual({ kind: "escape" });
  });

  test("a dialog keeps every key, so Esc cancels and Return presses the focused button", () => {
    expect(commandFor(press("Escape", { focus: "dialog" }))).toBeNull();
    expect(commandFor(press("Backspace", { ...cmd, focus: "dialog" }))).toBeNull();
  });

  test("? opens Help unless you are typing in a field", () => {
    expect(commandFor(press("?", { shiftKey: true }))).toEqual({ kind: "help" });
    expect(commandFor(press("?", { shiftKey: true, focus: "control" }))).toEqual({ kind: "help" });
    expect(commandFor(press("?", { shiftKey: true, focus: "text" }))).toBeNull();
    expect(commandFor(press("?", { ...cmd, shiftKey: true }))).toBeNull();
  });

  test("⌘/ opens Help from anywhere, even the search field", () => {
    expect(commandFor(press("/", cmd))).toEqual({ kind: "help" });
    expect(commandFor(press("/", { ...cmd, focus: "text" }))).toEqual({ kind: "help" });
    expect(commandFor(press("/", { ...cmd, altKey: true }))).toBeNull();
  });

  test("Help keys stay with an open dialog", () => {
    expect(commandFor(press("?", { shiftKey: true, focus: "dialog" }))).toBeNull();
    expect(commandFor(press("/", { ...cmd, focus: "dialog" }))).toBeNull();
  });

  test("ignores Control and Shift chords", () => {
    expect(commandFor(press("r", { ...cmd, shiftKey: true }))).toBeNull();
    expect(commandFor(press("f", { ctrlKey: true }))).toBeNull();
    expect(commandFor(press("k", { ...cmd, altKey: true }))).toBeNull();
  });

  test("⌘K opens the command palette and ⌘, Settings, even from the search field", () => {
    expect(commandFor(press("k", cmd))).toEqual({ kind: "palette" });
    expect(commandFor(press("k", { ...cmd, focus: "text" }))).toEqual({ kind: "palette" });
    expect(commandFor(press(",", cmd))).toEqual({ kind: "settings" });
    expect(commandFor(press(",", { ...cmd, focus: "text" }))).toEqual({ kind: "settings" });
    expect(commandFor(press("k", { ...cmd, focus: "dialog" }))).toBeNull();
  });

  test("/ focuses search unless you are typing in a field", () => {
    expect(commandFor(press("/"))).toEqual({ kind: "focusSearch" });
    expect(commandFor(press("/", { focus: "row" }))).toEqual({ kind: "focusSearch" });
    expect(commandFor(press("/", { focus: "control" }))).toEqual({ kind: "focusSearch" });
    expect(commandFor(press("/", { focus: "text" }))).toBeNull();
  });

  test("Return on a row opens its actions menu, never ends it; elsewhere it stays with the focused element", () => {
    expect(commandFor(press("Enter", { focus: "row" }))).toEqual({ kind: "moreActions" });
    expect(commandFor(press("Enter", { focus: "control" }))).toBeNull();
    expect(commandFor(press("Enter", { focus: "text" }))).toBeNull();
    expect(commandFor(press("Enter"))).toBeNull();
    expect(commandFor(press("Enter", { ...cmd, focus: "row" }))).toBeNull();
  });

  test("⌘. or → opens the row's More menu", () => {
    expect(commandFor(press(".", cmd))).toEqual({ kind: "moreActions" });
    expect(commandFor(press(".", { ...cmd, focus: "row" }))).toEqual({ kind: "moreActions" });
    expect(commandFor(press(".", { ...cmd, focus: "text" }))).toBeNull();
    expect(commandFor(press("ArrowRight", { focus: "row" }))).toEqual({ kind: "moreActions" });
    expect(commandFor(press("ArrowRight", { focus: "text" }))).toBeNull();
    expect(commandFor(press("ArrowRight", { focus: "control" }))).toBeNull();
  });

  test("⌘A selects every row, but selects text in a field", () => {
    expect(commandFor(press("a", cmd))).toEqual({ kind: "selectAll" });
    expect(commandFor(press("a", { ...cmd, focus: "row" }))).toEqual({ kind: "selectAll" });
    expect(commandFor(press("a", { ...cmd, focus: "text" }))).toBeNull();
  });

  test("⌘C on a row copies its PID, unless text is selected", () => {
    expect(commandFor(press("c", { ...cmd, focus: "row" }))).toEqual({ kind: "copyPid" });
    expect(commandFor(press("c", { ...cmd, focus: "row", textSelected: true }))).toBeNull();
    expect(commandFor(press("c", { ...cmd, focus: "text" }))).toBeNull();
    expect(commandFor(press("c", cmd))).toBeNull();
  });
});

describe("moveCursor", () => {
  const keys = [10, 20, 30];

  test("starts at the first row going down and the last going up", () => {
    expect(moveCursor(keys, null, 1)).toBe(10);
    expect(moveCursor(keys, null, -1)).toBe(30);
  });

  test("steps and stops at either end", () => {
    expect(moveCursor(keys, 10, 1)).toBe(20);
    expect(moveCursor(keys, 30, 1)).toBe(30);
    expect(moveCursor(keys, 10, -1)).toBe(10);
  });

  test("restarts when the active row left the list", () => {
    expect(moveCursor(keys, 99, 1)).toBe(10);
  });

  test("has no row in an empty list", () => {
    expect(moveCursor([], 10, 1)).toBeNull();
  });
});

describe("cursorAfterChange", () => {
  test("keeps the active row while it is still listed", () => {
    expect(cursorAfterChange([1, 2, 3], [3, 2, 1], 2)).toBe(2);
    expect(cursorAfterChange([1, 2], [1, 2], null)).toBeNull();
  });

  test("moves to the next row when the active one is gone", () => {
    expect(cursorAfterChange([1, 2, 3], [1, 3], 2)).toBe(3);
    expect(cursorAfterChange([1, 2, 3, 4], [1, 4], 2)).toBe(4);
  });

  test("falls back to the row before when the last one is gone", () => {
    expect(cursorAfterChange([1, 2, 3], [1, 2], 3)).toBe(2);
  });

  test("lands on the first row, or nothing, when no neighbour is left", () => {
    expect(cursorAfterChange([1, 2], [7, 8], 2)).toBe(7);
    expect(cursorAfterChange([1], [], 1)).toBeNull();
    expect(cursorAfterChange([1, 2], [5], 9)).toBe(5);
  });
});

describe("sameKeys", () => {
  test("compares keys in order", () => {
    expect(sameKeys([1, 2], [1, 2])).toBe(true);
    expect(sameKeys([1, 2], [2, 1])).toBe(false);
    expect(sameKeys([1], [1, 2])).toBe(false);
  });
});

describe("escapeStep", () => {
  test("in the search: text is cleared, then focus leaves to the list", () => {
    expect(escapeStep({ query: "node", inSearch: true, selected: 0 })).toBe("clearSearch");
    expect(escapeStep({ query: "", inSearch: true, selected: 0 })).toBe("leaveSearch");
  });

  test("leaving the search comes before clearing the selection", () => {
    expect(escapeStep({ query: "", inSearch: true, selected: 2 })).toBe("leaveSearch");
    expect(escapeStep({ query: "", inSearch: false, selected: 2 })).toBe("clearSelection");
  });

  test("on the list: a search left behind is cleared first, then the selection, then idle", () => {
    expect(escapeStep({ query: "node", inSearch: false, selected: 2 })).toBe("clearSearch");
    expect(escapeStep({ query: "", inSearch: false, selected: 0 })).toBe("idle");
  });

  test("the full sequence from typing in the search", () => {
    const steps = [];
    let state = { query: "node", inSearch: true, selected: 1 };
    for (;;) {
      const step = escapeStep(state);
      steps.push(step);
      if (step === "idle") break;
      if (step === "clearSearch") state = { ...state, query: "" };
      if (step === "leaveSearch") state = { ...state, inSearch: false };
      if (step === "clearSelection") state = { ...state, selected: 0 };
    }
    expect(steps).toEqual(["clearSearch", "leaveSearch", "clearSelection", "idle"]);
  });
});

describe("commandUnderCover", () => {
  const under = (
    key: string,
    cover: "settings" | "welcome" | null,
    extra: Partial<KeyPress> = {},
  ) => {
    const command = commandFor(press(key, extra));
    return command === null ? null : commandUnderCover(command, cover);
  };

  test("with nothing over the tabs every command passes", () => {
    expect(under("k", null, cmd)).toEqual({ kind: "palette" });
    expect(under("Escape", null)).toEqual({ kind: "escape" });
  });

  test("in Settings, Esc goes back and ⌘1 to ⌘3 go back to that tab", () => {
    expect(under("Escape", "settings")).toEqual({ kind: "escape" });
    expect(under("Escape", "settings", { focus: "control" })).toEqual({ kind: "escape" });
    expect(under("2", "settings", cmd)).toEqual({ kind: "tab", index: 1 });
  });

  test("in Settings no tab key reaches the hidden list", () => {
    for (const [key, extra] of [
      ["ArrowDown", {}],
      [" ", {}],
      ["Backspace", cmd],
      ["a", cmd],
      ["r", cmd],
      ["k", cmd],
      [",", cmd],
    ] as const) {
      expect(under(key, "settings", extra)).toBeNull();
    }
  });

  test("the Welcome takes no app keys, Esc and ⌘1 included", () => {
    expect(under("Escape", "welcome")).toBeNull();
    expect(under("1", "welcome", cmd)).toBeNull();
  });
});
