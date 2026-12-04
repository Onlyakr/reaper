import { createContext, useContext, useEffect, useRef } from "react";

import { commandFor, focusKindOf } from "./keymap";

/** What the active tab does for each key. */
export interface TabKeys {
  focusSearch: () => void;
  move: (by: -1 | 1) => void;
  toggleSelect: () => void;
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

/**
 * The one window key listener. App-level keys (tabs, Help, Esc closing the popover) go to the
 * callbacks here, the rest to the active tab's `TabKeys`.
 */
export function useKeyboard({
  slot,
  enabled,
  onTab,
  onEscapeIdle,
  onHelp,
}: {
  slot: TabKeysSlot;
  enabled: boolean;
  onTab: (index: 0 | 1 | 2) => void;
  onEscapeIdle: () => void;
  onHelp: () => void;
}) {
  const latest = useRef({ enabled, onTab, onEscapeIdle, onHelp });
  useEffect(() => {
    latest.current = { enabled, onTab, onEscapeIdle, onHelp };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const command = commandFor({
        key: event.key,
        metaKey: event.metaKey,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        focus: focusKindOf(document.activeElement),
      });
      if (command === null) return;
      // ⌘R and ⌘F belong to Reaper: never let the webview reload or open its own find.
      if (command.kind === "refresh" || command.kind === "focusSearch") event.preventDefault();
      const { enabled, onTab, onEscapeIdle, onHelp } = latest.current;
      const tab = slot.get();
      if (!enabled) return;
      event.preventDefault();
      switch (command.kind) {
        case "tab":
          return onTab(command.index);
        case "help":
          return onHelp();
        case "escape":
          if (!tab?.escape()) onEscapeIdle();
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
