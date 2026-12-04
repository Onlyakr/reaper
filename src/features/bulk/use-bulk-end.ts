import { useCallback, useState } from "react";

import { announce } from "@/lib/announce";
import type { EndOutcome } from "@/lib/commands";
import type { EndAction } from "@/lib/outcome-message";
import { playBulkSound } from "@/lib/sound";

import {
  bulkStartAnnouncement,
  summarizeOutcomes,
  type BulkResult,
  type Noun,
} from "./summarize-outcomes";
import { toastSummary } from "./toast-summary";

export interface BulkTarget {
  pid: number;
  name: string;
}

export interface BulkJob {
  action: EndAction;
  noun: Noun;
  targets: readonly BulkTarget[];
  end: (target: BulkTarget) => Promise<EndOutcome>;
  onEach?: (target: BulkTarget, outcome: EndOutcome) => void;
  onDone?: () => void;
}

/**
 * Ends Targets one by one through the same command a single row uses, then shows one summary
 * toast. `running` holds the PIDs not yet settled, so their rows can show progress.
 */
export function useBulkEnd() {
  const [running, setRunning] = useState<ReadonlySet<number>>(() => new Set());

  const run = useCallback(async ({ action, noun, targets, end, onEach, onDone }: BulkJob) => {
    if (targets.length === 0) return;
    setRunning(new Set(targets.map((target) => target.pid)));
    announce(bulkStartAnnouncement(action, targets.length, noun));
    const results: BulkResult[] = [];
    for (const target of targets) {
      const outcome = await end(target).catch((reason: unknown): EndOutcome => ({
        kind: "failed",
        reason: String(reason),
      }));
      results.push({ name: target.name, pid: target.pid, outcome });
      onEach?.(target, outcome);
      setRunning((current) => {
        const next = new Set(current);
        next.delete(target.pid);
        return next;
      });
    }
    toastSummary(summarizeOutcomes(action, noun, results));
    playBulkSound(results.map((result) => result.outcome));
    onDone?.();
  }, []);

  return { running, busy: running.size > 0, run };
}

/** One Target per PID, in list order: a Process can listen on several ports. */
export function uniqueByPid<T extends { pid: number }>(rows: readonly T[]): T[] {
  const seen = new Set<number>();
  return rows.filter((row) => {
    if (seen.has(row.pid)) return false;
    seen.add(row.pid);
    return true;
  });
}
