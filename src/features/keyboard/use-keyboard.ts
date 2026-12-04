import { createContext, useContext, useEffect, useRef } from "react";

import { copyPid } from "@/features/list/copy";

import {
  commandFor,
  commandUnderCover,
  escapeStep,
  focusKindOf,
  type Cover,
  type FocusKind,
} from "./keymap";
import { activeRowElement, focusList, openRowMenu, rowPid } from "./use-row-cursor";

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
  /** One step of `runEscape`. False when nothing was left to do. */
  escape: () => boolean;
}

/**
 * One Esc in a tab (see `escapeStep`): clears the search text, then leaves the search for the
 * list, then clears the selection. False when nothing was left to do.
 */
export function runEscape({
  query,
  setQuery,
  search,
  selected,
  clearSelection,
}: {
  query: string;
  setQuery: (query: string) => void;
  search: HTMLInputElement | null;
  selected: number;
  clearSelection: () => void;
}): boolean {
  const inSearch = search !== null && document.activeElement === search;
  switch (escapeStep({ query, inSearch, selected })) {
    case "clearSearch":
      setQuery("");
      return true;
    case "leaveSearch":
      focusList(search);
      return true;
    case "clearSelection":
      clearSelection();
      return true;
    case "idle":
      return false;
  }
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
  /** Leaves Settings for the list. */
  onCloseSettings: () => void;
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
  cover,
  ...appKeys
}: AppKeys & { slot: TabKeysSlot; cover: Cover }) {
  const latest = useRef({ cover, appKeys });
  useEffect(() => {
    latest.current = { cover, appKeys };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const focus = focusKindOf(document.activeElement);
      const pressed = commandFor({
        key: event.key,
        metaKey: event.metaKey,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        focus,
        textSelected: hasTextSelection(),
      });
      if (pressed === null) return;
      // ⌘R, ⌘F and ⌘A belong to Reaper: never let the webview reload, find or select the page.
      if (["refresh", "focusSearch", "selectAll"].includes(pressed.kind)) event.preventDefault();
      const { cover, appKeys } = latest.current;
      const command = commandUnderCover(pressed, cover);
      if (command === null) return;
      event.preventDefault();
      if (cover === "settings") {
        appKeys.onCloseSettings();
        if (command.kind === "tab") appKeys.onTab(command.index);
        return;
      }
      const tab = slot.get();
      switch (command.kind) {
        case "tab":
          return appKeys.onTab(command.index);
        case "help":
          return appKeys.onHelp();
        case "settings":
          return appKeys.onSettings();
        case "palette":
          return appKeys.onPalette();
        case "moreActions":
          openRowMenu(targetRow(focus));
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
