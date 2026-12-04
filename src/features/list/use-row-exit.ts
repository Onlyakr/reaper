import { useCallback, useMemo, useState } from "react";

import type { EndOutcome } from "@/lib/commands";

import { exitTimings, type ExitPhase } from "./row-progress";
import { withLeaving, type LeavingRow } from "./with-leaving";

export const hasEnded = (outcome: EndOutcome) =>
  outcome.kind === "ended" || outcome.kind === "endedAfterSigkill";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Exit<T> {
  rows: readonly LeavingRow<T>[];
  phase: ExitPhase;
}

/**
 * The exit of rows whose Target ended. `exit` shows the check on every row of a PID, then
 * collapses them, then runs `finish` (drop the row from the data) and lets go of the rows once
 * that has settled.
 */
export function useRowExit<T extends { pid: number }>(keyOf: (row: T) => string | number) {
  const [leaving, setLeaving] = useState<ReadonlyMap<number, Exit<T>>>(() => new Map());

  const exit = useCallback((pid: number, rows: readonly T[], finish: () => unknown) => {
    const update = (change: (next: Map<number, Exit<T>>) => void) =>
      setLeaving((current) => {
        const next = new Map(current);
        change(next);
        return next;
      });
    const snapshot = rows.flatMap((row, index) => (row.pid === pid ? [{ row, index }] : []));
    const { mark, collapse } = exitTimings(reducedMotion());
    update((next) => next.set(pid, { rows: snapshot, phase: "ended" }));
    window.setTimeout(() => {
      update((next) => next.set(pid, { rows: snapshot, phase: "collapsing" }));
      window.setTimeout(() => {
        void Promise.resolve(finish())
          .catch(() => undefined)
          .then(() => update((next) => next.delete(pid)));
      }, collapse);
    }, mark);
  }, []);

  const all = useMemo(() => [...leaving.values()].flatMap((exit) => exit.rows), [leaving]);
  const render = useCallback((rows: readonly T[]) => withLeaving(rows, all, keyOf), [all, keyOf]);
  const phaseOf = useCallback(
    (pid: number): ExitPhase | null => leaving.get(pid)?.phase ?? null,
    [leaving],
  );

  return { exit, render, phaseOf };
}

export type RowExit<T extends { pid: number }> = ReturnType<typeof useRowExit<T>>;
