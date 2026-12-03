import { Icon, LockIcon } from "@/components/icons";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Access } from "@/lib/commands";
import { KillButton } from "./kill-confirm";

/**
 * A row's trailing action: Kill for an Own Process, Kill as admin for a Foreign one, and a lock
 * with the reason for a Protected one. Needs a `TooltipProvider` above and a `group` row.
 */
export function KillRowAction({
  name,
  pid,
  access,
  protectedReason,
  killing,
  onKill,
}: {
  name: string;
  pid: number;
  access: Access;
  protectedReason: string | null;
  killing: boolean;
  onKill: () => void;
}) {
  if (access === "protected") {
    const reason = protectedReason ?? "Protected Process";
    return (
      <Tooltip>
        <TooltipTrigger
          aria-label={`Protected: ${reason}`}
          className="flex shrink-0 items-center gap-1 rounded-control px-1 text-caption text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Icon icon={LockIcon} size={14} strokeWidth={1.8} aria-hidden />
          <span>Protected</span>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-56 text-caption">
          {reason}
        </TooltipContent>
      </Tooltip>
    );
  }
  return (
    <KillButton
      name={name}
      pid={pid}
      elevate={access === "foreign"}
      killing={killing}
      onKill={onKill}
    />
  );
}
