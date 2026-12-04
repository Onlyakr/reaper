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
  return document.querySelector<HTMLElement>(`${ROW}[tabindex="0"]`);
}

/** A row's buttons, marked by `RowActions`. A Protected row has neither. */
export type RowButton = "main" | "more";

/**
 * Presses a row's button the way a click does, so a key takes the very same path: Quit runs,
 * Kill and Kill as admin open their confirm, More opens its menu. False when the row has none.
 */
export function pressRowButton(row: Element | null, which: RowButton): boolean {
  const button = row?.querySelector<HTMLButtonElement>(`[data-row-action='${which}']`);
  if (!button || button.disabled) return false;
  if (which === "more") button.focus();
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
    className: "outline-none",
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
