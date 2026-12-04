import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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
  const timers = useRef(new Set<number>());

  // A tab unmounts when it is left; an exit still on its way out has no rows left to finish.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) window.clearTimeout(timer);
      pending.clear();
    };
  }, []);

  const exit = useCallback((pid: number, rows: readonly T[], finish: () => unknown) => {
    const later = (run: () => void, ms: number) => {
      const timer = window.setTimeout(() => {
        timers.current.delete(timer);
        run();
      }, ms);
      timers.current.add(timer);
    };
    const update = (change: (next: Map<number, Exit<T>>) => void) =>
      setLeaving((current) => {
        const next = new Map(current);
        change(next);
        return next;
      });
    const snapshot = rows.flatMap((row, index) => (row.pid === pid ? [{ row, index }] : []));
    const { mark, collapse } = exitTimings(reducedMotion());
    update((next) => next.set(pid, { rows: snapshot, phase: "ended" }));
    later(() => {
      update((next) => next.set(pid, { rows: snapshot, phase: "collapsing" }));
      later(() => {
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
