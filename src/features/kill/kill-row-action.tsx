import type { ReactNode } from "react";

import { copyPid, copyToClipboard } from "@/features/list/copy";
import { ProtectedLock, RowActions, type MoreAction } from "@/features/list/row-actions";
import type { ExitPhase } from "@/features/list/row-progress";
import { StatusChip } from "@/features/list/status-chip";
import type { Access } from "@/lib/commands";

/** The status word for who owns a Process: Yours, Needs admin password, Protected. */
export function AccessChip({ access }: { access: Access }) {
  switch (access) {
    case "own":
      return <StatusChip tone="success">Yours</StatusChip>;
    case "foreign":
      return <StatusChip tone="warning">Needs admin password</StatusChip>;
    case "protected":
      return <StatusChip tone="neutral">Protected</StatusChip>;
  }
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
  exit,
  onKill,
}: {
  name: string;
  pid: number;
  port?: number;
  access: Access;
  protectedReason: string | null;
  killing: boolean;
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
          busyLabel: "Killing…",
          accessibleName: `${access === "foreign" ? "Kill as admin" : "Kill"} ${name}, PID ${pid}`,
          busy: killing,
          exit,
          onClick: onKill,
        }}
        more={more}
      />
    </ActionColumn>
  );
}

/** As wide as "Kill as admin…" and More, so the columns before it line up on every row. */
function ActionColumn({ children }: { children: ReactNode }) {
  return <div className="flex w-36 shrink-0 justify-end">{children}</div>;
}
