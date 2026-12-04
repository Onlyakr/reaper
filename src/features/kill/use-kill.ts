import { useCallback, useState } from "react";
import { hasEnded } from "@/features/list/use-row-exit";
import { killProcess, type Access, type EndOutcome } from "@/lib/commands";
import { playOutcomeSound, playSound } from "@/lib/sound";
import { toastOutcome } from "@/lib/toast-outcome";
import type { KillRequest } from "./kill-confirm";

/** A row's Kill request: Foreign Processes go through Elevation. */
export function killRequestFor(row: {
  pid: number;
  name: string;
  user: string | null;
  access: Access;
}): KillRequest {
  return { pid: row.pid, name: row.name, user: row.user, elevate: row.access === "foreign" };
}

/**
 * The confirm, Kill and outcome flow shared by the Ports and Processes tabs. `onEnded` plays the
 * row's exit; any other outcome toasts and refreshes.
 */
export function useKill(
  onSettled: () => unknown,
  onEnded: (pid: number, outcome: EndOutcome, name: string) => void,
) {
  const [confirming, setConfirming] = useState<KillRequest | null>(null);
  const [killing, setKilling] = useState<ReadonlySet<number>>(new Set());

  const kill = useCallback(
    ({ pid, name, elevate }: KillRequest) => {
      setConfirming(null);
      setKilling((current) => new Set(current).add(pid));
      if (elevate) playSound("nudge");
      void killProcess(pid, elevate)
        .catch((error: unknown) => ({ kind: "failed" as const, reason: String(error) }))
        .then((outcome) => {
          toastOutcome("Kill", name, pid, outcome);
          playOutcomeSound(outcome);
          setKilling((current) => {
            const next = new Set(current);
            next.delete(pid);
            return next;
          });
          if (hasEnded(outcome)) onEnded(pid, outcome, name);
          else void onSettled();
        });
    },
    [onSettled, onEnded],
  );

  const cancel = useCallback(() => setConfirming(null), []);

  return { confirming, killing, requestKill: setConfirming, cancel, kill };
}
