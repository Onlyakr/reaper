import { useMemo, useState } from "react";

import type { ConfirmRequest } from "@/components/confirm-dialog";
import { PROCESS, countOf, nameList } from "@/features/bulk/summarize-outcomes";
import { uniqueByPid, useBulkEnd } from "@/features/bulk/use-bulk-end";
import { useSelection } from "@/features/bulk/use-selection";
import { sigkillAfter, useGracePeriod } from "@/features/settings/use-grace-period";
import { hasEnded } from "@/features/list/use-row-exit";
import { killProcess, type Access } from "@/lib/commands";

export interface KillableRow {
  pid: number;
  name: string;
  access: Access;
}

/**
 * Selection and bulk Kill for the Ports and Processes tabs. Only Own Processes can be selected:
 * a Foreign one needs its own admin dialog (ADR 0002) and a Protected one is never ended.
 */
export function useBulkKill(
  rows: readonly KillableRow[],
  onSettled: () => unknown,
  onEnded: (pid: number) => void,
) {
  const selectable = useMemo(
    () => rows.filter((row) => canSelectForKill(row)).map((row) => row.pid),
    [rows],
  );
  const { selected, toggle, clear, selectAll } = useSelection(selectable);
  const { running, busy, run } = useBulkEnd();
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const graceSecs = useGracePeriod();
  const targets = useMemo(
    () => uniqueByPid(rows.filter((row) => selected.has(row.pid))),
    [rows, selected],
  );

  const killSelected = () => {
    if (targets.length === 0 || busy) return;
    const count = countOf(targets.length, PROCESS);
    setConfirm({
      title: `Kill ${count}?`,
      description: `${nameList(targets.map((target) => target.name))} each get SIGTERM, then ${sigkillAfter(graceSecs)}.`,
      confirmLabel: `Kill ${count}`,
      tone: "danger",
      onConfirm: () => {
        clear();
        void run({
          action: "Kill",
          noun: PROCESS,
          targets,
          end: (target) => killProcess(target.pid, false),
          onEach: (target, outcome) => {
            if (hasEnded(outcome)) onEnded(target.pid);
          },
          onDone: () => void onSettled(),
        });
      },
    });
  };

  return {
    selected,
    toggle,
    clear,
    /** Selects the given rows that can be selected (Own Processes). */
    selectAll: (shown: readonly KillableRow[]) =>
      selectAll(shown.filter((row) => canSelectForKill(row)).map((row) => row.pid)),
    running,
    busy,
    targets,
    killSelected,
    confirm,
    closeConfirm: () => setConfirm(null),
  };
}

export const canSelectForKill = (row: { access: Access }) => row.access === "own";

export type BulkKill = ReturnType<typeof useBulkKill>;
