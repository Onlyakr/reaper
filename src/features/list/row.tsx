import type { ReactNode } from "react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ACTIVE_ROW, type RowCursorProps } from "@/features/keyboard/use-row-cursor";

import type { ExitPhase } from "./row-progress";

/**
 * One 52 px row of a list. An ended row stops taking clicks; a collapsing one fades and collapses,
 * and is hidden from VoiceOver.
 */
export function Row({
  cursorProps,
  selected,
  exit,
  children,
}: {
  cursorProps: RowCursorProps;
  selected: boolean;
  exit: ExitPhase | null;
  children: ReactNode;
}) {
  return (
    <li
      {...cursorProps}
      aria-hidden={exit === "collapsing" || undefined}
      className={cn(
        "flex h-13 items-center gap-3 overflow-hidden border-b px-4",
        ACTIVE_ROW,
        selected && "bg-hover",
        exit !== null && "pointer-events-none",
        exit === "collapsing" && "animate-row-exit motion-reduce:animate-none",
      )}
    >
      {children}
    </li>
  );
}

/** The row's name and its secondary line (status chip, then PID, port, user in mono). */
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
      <span className="flex min-w-0 items-center gap-1.5 font-mono text-caption leading-tight text-fg-muted">
        {children}
      </span>
    </div>
  );
}

/** The list area: a hairline above, then the rows or one sentence saying what would show. */
export function ListArea({ children }: { children: ReactNode }) {
  return <div className="min-h-0 flex-1 overflow-y-auto border-t">{children}</div>;
}

export function ListMessage({ children }: { children: ReactNode }) {
  return <p className="px-4 py-6 text-center text-body text-pretty text-fg-muted">{children}</p>;
}

/** An inline banner above the list: what happened, and Retry. */
export function ListError({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="mx-4 mb-2 flex shrink-0 items-center gap-3 rounded-control border border-danger/40 bg-danger/10 px-3 py-2 text-body"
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
    <div aria-busy aria-label={label}>
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex h-13 items-center gap-3 border-b px-4">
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
