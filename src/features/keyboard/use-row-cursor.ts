import { useId, useLayoutEffect, useRef, useState, type FocusEvent } from "react";

import { cursorAfterChange, moveCursor, sameKeys } from "./keymap";

/** Spread onto a row's `<li>`. One row is in the Tab order at a time; ↑ ↓ move focus between rows. */
export interface RowCursorProps {
  id: string;
  tabIndex: 0 | -1;
  "data-row": "";
  onFocus: () => void;
}

const ROW = "[data-row]";

/** The row that takes focus back when the element it came from is gone (see ConfirmDialog). */
export function activeRowElement(): HTMLElement | null {
  // A tab panel on its way out stays in the page for a moment, inert; its row is not the one.
  const rows = document.querySelectorAll<HTMLElement>(`${ROW}[tabindex="0"]`);
  return [...rows].find((row) => row.closest("[hidden], [inert]") === null) ?? null;
}

/** Leaves a field for the list: focus goes to the active row (or the first), else just away. */
export function focusList(from: HTMLElement | null) {
  const row = activeRowElement();
  if (row) row.focus({ preventScroll: true });
  else from?.blur();
}

/**
 * After a tab switch from the keyboard: focus goes to the shown list's active row, so ↑ ↓ and
 * VoiceOver go on from there. A tab loads its rows after it mounts, so this waits for the first
 * row (up to `waitMs`), then falls back to `fallback`. It never takes focus the user has since
 * moved. Returns a cancel.
 */
export function focusListWhenReady(fallback: HTMLElement | null, waitMs = 1500): () => void {
  const start = document.activeElement;
  const untouched = () => {
    const now = document.activeElement;
    return now === null || now === document.body || now === start;
  };
  const tryRow = () => {
    const row = activeRowElement();
    if (row === null) return false;
    if (untouched()) row.focus({ preventScroll: true });
    return true;
  };
  if (tryRow()) return () => {};
  const observer = new MutationObserver(() => {
    if (tryRow()) stop();
  });
  const timer = window.setTimeout(() => {
    stop();
    if (untouched()) fallback?.focus();
  }, waitMs);
  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
  };
  observer.observe(document.body, { childList: true, subtree: true });
  return stop;
}

/**
 * Opens a row's actions menu (marked by `RowActions`) the way a keyboard press does, so its first
 * item, the main action, is highlighted and Return runs it. False when the row has none (Protected).
 */
export function openRowMenu(row: Element | null): boolean {
  const button = row?.querySelector<HTMLButtonElement>("[data-row-action='more']");
  if (!button || button.disabled) return false;
  button.focus();
  // A click with no pointer (detail 0) counts as a keyboard open in Base UI's Menu.
  button.click();
  return true;
}

/** The PID a row is about (`data-pid` on the row). */
export function rowPid(row: Element | null): number | null {
  const pid = row instanceof HTMLElement ? Number(row.dataset.pid) : Number.NaN;
  return Number.isInteger(pid) ? pid : null;
}

/**
 * The keyboard's active row in a list (roving focus). ↑ ↓ move real focus, so VoiceOver reads
 * each row. When the focused row, or the button in it, goes away, focus moves to the next row
 * instead of being lost.
 */
export function useRowCursor<K extends string | number>(keys: readonly K[]) {
  const [active, setActive] = useState<K | null>(null);
  const [known, setKnown] = useState(keys);
  const listId = useId();
  const focusInside = useRef(false);

  if (!sameKeys(known, keys)) {
    setKnown(keys);
    const next = cursorAfterChange(known, keys, active);
    if (next !== active) setActive(next);
  }
  const current = active !== null && keys.includes(active) ? active : null;
  const tabStop = current ?? keys[0] ?? null;
  const rowId = (key: K) => `${listId}-${key}`;

  const focusRow = (key: K) => {
    const row = document.getElementById(rowId(key));
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: "nearest" });
  };

  const move = (by: -1 | 1) => {
    const next = moveCursor(keys, current, by);
    setActive(next);
    if (next !== null) focusRow(next);
  };

  // Focus that was in the list and fell to the page (its element unmounted) goes to the active row.
  useLayoutEffect(() => {
    if (!focusInside.current || tabStop === null) return;
    const focused = document.activeElement;
    if (focused !== null && focused !== document.body && focused.isConnected) return;
    document.getElementById(rowId(tabStop))?.focus({ preventScroll: true });
  });

  const listProps = {
    // A container, so rows can give up width when the list is narrow (`narrow-list`).
    className: "outline-none @container/list",
    onFocus: () => {
      focusInside.current = true;
    },
    onBlur: (event: FocusEvent<HTMLUListElement>) => {
      const to = event.relatedTarget;
      if (to instanceof Node && event.currentTarget.contains(to)) return;
      if (to !== null) {
        focusInside.current = false;
        return;
      }
      // No new target: the element was removed (keep watching) or focus left the page.
      const from = event.target;
      window.setTimeout(() => {
        if (from.isConnected && document.activeElement !== from) focusInside.current = false;
      }, 0);
    },
  };

  const rowProps = (key: K): RowCursorProps => ({
    id: rowId(key),
    tabIndex: key === tabStop ? 0 : -1,
    "data-row": "",
    onFocus: () => setActive(key),
  });

  return { active: current, move, listProps, rowProps };
}
