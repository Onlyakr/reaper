import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { RowCursorProps } from "@/features/keyboard/use-row-cursor";

import type { ExitPhase } from "./row-progress";

/**
 * One 56 px row of a list. Focus lands on the row itself, which VoiceOver reads as `label`, then
 * `description` (a Protected Process's reason). An ended row stops taking clicks; a collapsing one
 * fades and collapses, and is hidden from VoiceOver.
 */
export function Row({
  cursorProps,
  pid,
  label,
  description,
  selected,
  exit,
  children,
}: {
  cursorProps: RowCursorProps;
  /** The PID ⌘C copies. */
  pid: number;
  label: string;
  description?: string | null;
  selected: boolean;
  exit: ExitPhase | null;
  children: ReactNode;
}) {
  const descriptionId = useId();
  return (
    <li
      {...cursorProps}
      data-pid={pid}
      aria-label={label}
      aria-describedby={description ? descriptionId : undefined}
      aria-hidden={exit === "collapsing" || undefined}
      className={cn(
        "flex h-14 items-center gap-3 overflow-hidden border-b px-4 outline-none last:border-b-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        selected && "bg-hover",
        exit !== null && "pointer-events-none",
        exit === "collapsing" && "animate-row-exit motion-reduce:animate-none",
      )}
    >
      {description && (
        <span id={descriptionId} hidden>
          {description}
        </span>
      )}
      {children}
    </li>
  );
}

/**
 * The row's name and its secondary line (status chip, then PID, port, user in mono). Only the name
 * gets an ellipsis. The secondary line is a container: when it runs short, the chip takes its
 * short word and the address or user goes before the PID, which always shows whole. Nothing in it
 * ever spills under the actions.
 */
export function RowText({
  name,
  dimmed = false,
  children,
}: {
  name: ReactNode;
  dimmed?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span
        className={cn("truncate text-body leading-tight font-medium", dimmed && "text-fg-muted")}
      >
        {name}
      </span>
      <span className="@container flex min-w-0 items-center gap-1.5 overflow-hidden font-mono text-caption leading-tight text-fg-muted">
        {children}
      </span>
    </div>
  );
}

/**
 * The list area: the rows, or one sentence saying what would show. Space, not a line, sets it off.
 * The scrollbar gutter is always kept (with "Always show scroll bars" on), so a list that starts
 * to scroll, or a tab switch, does not shift the rows sideways.
 */
export function ListArea({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">{children}</div>;
}

export function ListMessage({ children }: { children: ReactNode }) {
  return <p className="px-4 py-8 text-center text-body text-pretty text-fg-muted">{children}</p>;
}

/** An inline banner above the list: what happened, and Retry. */
export function ListError({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mx-4 mb-4 flex shrink-0 items-center gap-3 rounded-panel border border-danger/40 bg-danger/10 px-3 py-2.5 text-body"
    >
      <span className="min-w-0 flex-1">{children}</span>
      <Button size="sm" variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

export function SkeletonRows({ label, icon = false }: { label: string; icon?: boolean }) {
  return (
    <div aria-busy>
      <span className="sr-only">{label}</span>
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          aria-hidden
          className="flex h-14 items-center gap-3 border-b px-4 last:border-b-0"
        >
          {icon && <Skeleton className="size-7.5 rounded-control" />}
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-24" />
          </div>
          <Skeleton className="h-6.5 w-14 rounded-control" />
        </div>
      ))}
    </div>
  );
}
