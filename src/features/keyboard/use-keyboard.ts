import { createContext, useContext, useEffect, useRef } from "react";

import { copyPid } from "@/features/list/copy";

import { commandFor, focusKindOf, type FocusKind } from "./keymap";
import { activeRowElement, pressRowButton, rowPid } from "./use-row-cursor";

/** What the active tab does for each key. */
export interface TabKeys {
  focusSearch: () => void;
  move: (by: -1 | 1) => void;
  toggleSelect: () => void;
  /** Selects every row in the list that can be selected. */
  selectAll: () => void;
  end: () => void;
  forceEnd?: () => void;
  refresh: () => void;
  /** Clears the search, then the selection. False when nothing was left to clear. */
  escape: () => boolean;
}

/** Holds the mounted tab's keys. Only the active tab is mounted. */
export interface TabKeysSlot {
  get: () => TabKeys | null;
  set: (keys: TabKeys) => void;
  release: (keys: TabKeys) => void;
}

export function createTabKeysSlot(): TabKeysSlot {
  let current: TabKeys | null = null;
  return {
    get: () => current,
    set: (keys) => {
      current = keys;
    },
    release: (keys) => {
      if (current === keys) current = null;
    },
  };
}

export const TabKeysContext = createContext<TabKeysSlot>(createTabKeysSlot());

/** Hands this tab's key actions to the one key listener in `useKeyboard`. */
export function useTabKeys(keys: TabKeys) {
  const slot = useContext(TabKeysContext);
  useEffect(() => {
    slot.set(keys);
    return () => slot.release(keys);
  });
}

/** App-level keys: they work the same on every tab. */
export interface AppKeys {
  onTab: (index: 0 | 1 | 2) => void;
  onEscapeIdle: () => void;
  onHelp: () => void;
  onSettings: () => void;
  onPalette: () => void;
}

/** The row the row keys act on: the focused row, else the list's active row. */
function targetRow(focus: FocusKind): Element | null {
  return focus === "row" ? document.activeElement : activeRowElement();
}

function hasTextSelection(): boolean {
  const selection = window.getSelection();
  return selection !== null && !selection.isCollapsed && selection.toString() !== "";
}

/**
 * The one window key listener. App-level keys (tabs, Help, Settings, the command palette, Esc
 * closing the popover) go to `AppKeys`, row keys to the row's own buttons, the rest to the active
 * tab's `TabKeys`.
 */
export function useKeyboard({
  slot,
  enabled,
  ...appKeys
}: AppKeys & { slot: TabKeysSlot; enabled: boolean }) {
  const latest = useRef({ enabled, appKeys });
  useEffect(() => {
    latest.current = { enabled, appKeys };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const focus = focusKindOf(document.activeElement);
      const command = commandFor({
        key: event.key,
        metaKey: event.metaKey,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        focus,
        textSelected: hasTextSelection(),
      });
      if (command === null) return;
      // ⌘R, ⌘F and ⌘A belong to Reaper: never let the webview reload, find or select the page.
      if (["refresh", "focusSearch", "selectAll"].includes(command.kind)) event.preventDefault();
      const { enabled, appKeys } = latest.current;
      const tab = slot.get();
      if (!enabled) return;
      event.preventDefault();
      switch (command.kind) {
        case "tab":
          return appKeys.onTab(command.index);
        case "help":
          return appKeys.onHelp();
        case "settings":
          return appKeys.onSettings();
        case "palette":
          return appKeys.onPalette();
        case "mainAction":
          pressRowButton(targetRow(focus), "main");
          return;
        case "moreActions":
          pressRowButton(targetRow(focus), "more");
          return;
        case "copyPid": {
          const pid = rowPid(targetRow(focus));
          if (pid !== null) copyPid(pid).onSelect();
          return;
        }
        case "selectAll":
          return tab?.selectAll();
        case "escape":
          if (!tab?.escape()) appKeys.onEscapeIdle();
          return;
        case "move":
          return tab?.move(command.by);
        case "focusSearch":
          return tab?.focusSearch();
        case "toggleSelect":
          return tab?.toggleSelect();
        case "end":
          return tab?.end();
        case "forceEnd":
          return tab?.forceEnd?.();
        case "refresh":
          return tab?.refresh();
      }
    };
    // Capture, so a focused field or button cannot swallow ⌘F or ⌘R first.
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [slot]);
}
