import type { ReactNode } from "react";

import { copyPid, copyToClipboard } from "@/features/list/copy";
import { ProtectedLock, RowActions, type MoreAction } from "@/features/list/row-actions";
import type { ExitPhase } from "@/features/list/row-progress";
import { StatusChip } from "@/features/list/status-chip";
import type { Access } from "@/lib/commands";

import { ACCESS_WORD } from "./access-word";

/** The status chip for who owns a Process: Yours, Needs admin password, Protected. */
export function AccessChip({ access }: { access: Access }) {
  return <StatusChip word={ACCESS_WORD[access]} />;
}

/**
 * A row's actions on the Ports and Processes tabs: Kill for an Own Process, Kill as admin for a
 * Foreign one, and only a lock with the reason for a Protected one.
 */
export function KillRowAction({
  name,
  pid,
  port,
  access,
  protectedReason,
  killing,
  inBulk,
  exit,
  onKill,
}: {
  name: string;
  pid: number;
  port?: number;
  access: Access;
  protectedReason: string | null;
  killing: boolean;
  inBulk: boolean;
  exit: ExitPhase | null;
  onKill: () => void;
}) {
  if (access === "protected") {
    return (
      <ActionColumn>
        <ProtectedLock name={name} reason={protectedReason ?? "Protected Process"} />
      </ActionColumn>
    );
  }
  const label = access === "foreign" ? "Kill as admin…" : "Kill";
  const more: MoreAction[] = [copyPid(pid)];
  if (port !== undefined) {
    more.push({
      label: "Copy port",
      onSelect: () => copyToClipboard(String(port), `port ${port}`),
    });
  }
  return (
    <ActionColumn>
      <RowActions
        target={name}
        main={{
          label,
          shortLabel: access === "foreign" ? "Kill…" : undefined,
          busyLabel: "Killing…",
          accessibleName: `${access === "foreign" ? "Kill as admin" : "Kill"} ${name}, PID ${pid}`,
          busy: killing,
          inBulk,
          exit,
          onClick: onKill,
        }}
        more={more}
      />
    </ActionColumn>
  );
}

/**
 * As wide as "Kill as admin…" and More, so the columns before it line up on every row. In a narrow
 * list the button says "Kill…" (its tooltip and VoiceOver name still say "Kill as admin"), so the
 * column gives its width to the name and PID.
 */
function ActionColumn({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-[10.3em] shrink-0 justify-end narrow-list:w-[5.6em]">{children}</div>
  );
}
