import { useId, useRef, useState, type FocusEvent } from "react";

import { moveCursor } from "./keymap";

/** Ring on the active row while the list has keyboard focus. No transition: keys move it at once. */
export const ACTIVE_ROW =
  "group-focus-visible/list:data-active:ring-2 group-focus-visible/list:data-active:ring-inset group-focus-visible/list:data-active:ring-accent";

/** Spread onto a row's `<li>`, with `ACTIVE_ROW` in its classes. */
export interface RowCursorProps {
  id: string;
  "aria-current": "true" | undefined;
  "data-active": "" | undefined;
}

/** The keyboard's active row in a list, moved by ↑ ↓. The list itself takes focus. */
export function useRowCursor<K extends string | number>(keys: readonly K[]) {
  const [active, setActive] = useState<K | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const current = active !== null && keys.includes(active) ? active : null;
  const rowId = (key: K) => `${listId}-${key}`;

  const move = (by: -1 | 1) => {
    const next = moveCursor(keys, current, by);
    setActive(next);
    listRef.current?.focus({ preventScroll: true });
    if (next !== null) document.getElementById(rowId(next))?.scrollIntoView({ block: "nearest" });
  };

  const listProps = {
    ref: listRef,
    tabIndex: keys.length > 0 ? 0 : -1,
    className: "group/list outline-none",
    onFocus: (event: FocusEvent<HTMLUListElement>) => {
      if (event.target === event.currentTarget && current === null && keys.length > 0) {
        setActive(keys[0]);
      }
    },
  };

  const rowProps = (key: K): RowCursorProps => ({
    id: rowId(key),
    "aria-current": key === current ? "true" : undefined,
    "data-active": key === current ? "" : undefined,
  });

  return { active: current, move, listProps, rowProps };
}
