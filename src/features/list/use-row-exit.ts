import { useCallback, useMemo, useState } from "react";

import type { EndOutcome } from "@/lib/commands";

import { withLeaving, type LeavingRow } from "./with-leaving";

/** DESIGN.md Motion: a row that ends fades and collapses in 150 ms. */
const ROW_EXIT_MS = 150;

export const hasEnded = (outcome: EndOutcome) =>
  outcome.kind === "ended" || outcome.kind === "endedAfterSigkill";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The exit of rows whose Target ended. `exit` plays it for every row of a PID, then runs
 * `finish` (drop the row from the data) and lets go of the rows once that has settled.
 */
export function useRowExit<T extends { pid: number }>(keyOf: (row: T) => string | number) {
  const [leaving, setLeaving] = useState<ReadonlyMap<number, readonly LeavingRow<T>[]>>(
    () => new Map(),
  );

  const exit = useCallback((pid: number, rows: readonly T[], finish: () => unknown) => {
    const snapshot = rows.flatMap((row, index) => (row.pid === pid ? [{ row, index }] : []));
    setLeaving((current) => new Map(current).set(pid, snapshot));
    window.setTimeout(
      () => {
        void Promise.resolve(finish())
          .catch(() => undefined)
          .then(() =>
            setLeaving((current) => {
              const next = new Map(current);
              next.delete(pid);
              return next;
            }),
          );
      },
      reducedMotion() ? 0 : ROW_EXIT_MS,
    );
  }, []);

  const all = useMemo(() => [...leaving.values()].flat(), [leaving]);
  const render = useCallback((rows: readonly T[]) => withLeaving(rows, all, keyOf), [all, keyOf]);
  const isLeaving = useCallback((pid: number) => leaving.has(pid), [leaving]);

  return { exit, render, isLeaving };
}

export type RowExit<T extends { pid: number }> = ReturnType<typeof useRowExit<T>>;
