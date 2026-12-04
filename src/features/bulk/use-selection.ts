import { useCallback, useMemo, useState } from "react";

import { playSound } from "@/lib/sound";

/**
 * Rows the user checked, by PID. Only PIDs still in `selectable` count, so a row that ends,
 * leaves the list or stops being selectable drops out of the selection on its own.
 */
export function useSelection(selectable: readonly number[]) {
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set());

  const selected = useMemo<ReadonlySet<number>>(
    () => new Set(selectable.filter((pid) => picked.has(pid))),
    [picked, selectable],
  );

  const toggle = useCallback((pid: number) => {
    playSound("check");
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  }, []);

  const clear = useCallback(() => setPicked(new Set()), []);

  /** Adds every PID in `pids` (the rows the list shows) to the selection. */
  const selectAll = useCallback((pids: readonly number[]) => {
    if (pids.length === 0) return;
    playSound("check");
    setPicked((current) => new Set([...current, ...pids]));
  }, []);

  return { selected, toggle, clear, selectAll };
}
