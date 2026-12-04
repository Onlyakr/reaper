import type { RefObject } from "react";

import { runEscape, useTabKeys } from "@/features/keyboard/use-keyboard";

import { canSelectForKill, type BulkKill, type KillableRow } from "./use-bulk-kill";
import type { KillRequest } from "./kill-confirm";
import { killRequestFor } from "./use-kill";

/** Keys for the Ports and Processes tabs: ⌘⌫ Kills the selection, or else the active row. */
export function useKillTabKeys({
  searchRef,
  query,
  setQuery,
  move,
  visible,
  active,
  bulk,
  killing,
  requestKill,
  refresh,
}: {
  searchRef: RefObject<HTMLInputElement | null>;
  query: string;
  setQuery: (query: string) => void;
  move: (by: -1 | 1) => void;
  /** The rows the list shows, for ⌘A. */
  visible: readonly KillableRow[];
  active: (KillableRow & { user: string | null }) | null;
  bulk: BulkKill;
  killing: ReadonlySet<number>;
  requestKill: (request: KillRequest) => void;
  refresh: () => void;
}) {
  useTabKeys({
    focusSearch: () => {
      searchRef.current?.focus();
      searchRef.current?.select();
    },
    move,
    toggleSelect: () => {
      if (active && canSelectForKill(active)) bulk.toggle(active.pid);
    },
    selectAll: () => bulk.selectAll(visible),
    end: () => {
      if (bulk.busy) return;
      if (bulk.selected.size > 0) bulk.killSelected();
      else if (active && active.access !== "protected" && !killing.has(active.pid)) {
        requestKill(killRequestFor(active));
      }
    },
    refresh,
    escape: () =>
      runEscape({
        query,
        setQuery,
        search: searchRef.current,
        selected: bulk.selected.size,
        clearSelection: bulk.clear,
      }),
  });
}
