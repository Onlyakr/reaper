import { useEffect, useId, useRef } from "react";

import { Icon, LockIcon, MoreIcon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import StatusMark from "@/components/status-mark";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { announce } from "@/lib/announce";

import {
  progressAnnouncement,
  rowProgress,
  type ExitPhase,
  type RowProgress,
} from "./row-progress";

/** The labelled button a row always shows: Quit, Kill or Kill as admin…. */
export interface MainAction {
  label: string;
  busyLabel: string;
  /** Includes the Target, so VoiceOver says what it ends: "Quit Discord". */
  accessibleName: string;
  busy: boolean;
  /** Part of a bulk end, which announces itself and its summary, so the row stays quiet. */
  inBulk: boolean;
  /** Set once the Target ended, while the row shows its check and collapses. */
  exit: ExitPhase | null;
  onClick: () => void;
}

/** A rarer action in the row's More (⋯) menu. A risky one says what happens. */
export interface MoreAction {
  label: string;
  onSelect: () => void;
  risk?: string;
  keys?: string;
}

/** Return on the row, or on the button itself. ⌘⌫ also works (Help lists both). */
const MAIN_KEYS = "enter";
const MORE_KEYS = "mod+period";

/**
 * A row's actions, always visible: the main action and a More menu. While the main action runs
 * they give way to a mark, which turns into a check if the Target ended; any other outcome brings
 * the buttons back. Each step is said through the one live region, since the row itself goes quiet
 * when it collapses.
 */
export function RowActions({
  target,
  main,
  more,
}: {
  target: string;
  main: MainAction;
  more: readonly MoreAction[];
}) {
  const progress = rowProgress(main.busy, main.exit);
  useProgressAnnouncement(progress, target, main);
  return (
    <div className="flex shrink-0 items-center gap-1">
      {progress === "idle" ? (
        <IdleActions target={target} main={main} more={more} />
      ) : (
        <EndProgress progress={progress} label={main.busyLabel} />
      )}
    </div>
  );
}

function useProgressAnnouncement(progress: RowProgress, target: string, main: MainAction) {
  const bulk = useRef(false);
  const latest = useRef({ target, main });
  useEffect(() => {
    latest.current = { target, main };
  });
  useEffect(() => {
    const { target, main } = latest.current;
    if (progress === "idle") bulk.current = false;
    else if (progress === "running") bulk.current = main.inBulk;
    // A bulk row may go straight from idle to ended; it is quiet if it never showed as running.
    if (bulk.current || (progress === "ended" && main.inBulk)) return;
    const text = progressAnnouncement(progress, target, main.busyLabel);
    if (text !== null) announce(text);
  }, [progress]);
}

function IdleActions({
  target,
  main,
  more,
}: {
  target: string;
  main: MainAction;
  more: readonly MoreAction[];
}) {
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              size="xs"
              variant="secondary"
              onClick={main.onClick}
              aria-label={main.accessibleName}
              aria-keyshortcuts="Enter Meta+Backspace"
              data-row-action="main"
            />
          }
        >
          {main.label}
        </TooltipTrigger>
        <TooltipContent>
          {main.accessibleName}
          <ShortcutKeys keys={MAIN_KEYS} />
        </TooltipContent>
      </Tooltip>
      <MoreMenu target={target} items={more} />
    </>
  );
}

/** The mark in the action slot: spinning while the end runs, a check once the Target ended. */
function EndProgress({ progress, label }: { progress: RowProgress; label: string }) {
  const ended = progress === "ended";
  return (
    <span aria-hidden className="flex h-6.5 items-center gap-1.5 px-1 text-caption text-fg-muted">
      <StatusMark status={ended ? "done" : "running"} size={16} strokeWidth={1.8} />
      {ended ? "Ended" : label}
    </span>
  );
}

function MoreMenu({ target, items }: { target: string; items: readonly MoreAction[] }) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`More actions for ${target}`}
                  aria-keyshortcuts="Meta+. ArrowRight"
                  data-row-action="more"
                />
              }
            />
          }
        >
          <Icon icon={MoreIcon} strokeWidth={2} />
        </TooltipTrigger>
        <TooltipContent>
          More: {items.map((item) => item.label).join(", ")}
          <ShortcutKeys keys={MORE_KEYS} />
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-60">
        {items.map((item) => (
          <DropdownMenuItem
            key={item.label}
            variant={item.risk ? "destructive" : "default"}
            onClick={item.onSelect}
            className="flex-wrap"
          >
            <span>{item.label}</span>
            {item.keys && (
              <DropdownMenuShortcut>
                <ShortcutKeys keys={item.keys} />
              </DropdownMenuShortcut>
            )}
            {item.risk && <span className="w-full text-caption text-fg-muted">{item.risk}</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Where a Protected row's actions would be: a lock named for the Target, described by the reason
 * (also its tooltip).
 */
export function ProtectedLock({ name, reason }: { name: string; reason: string }) {
  const reasonId = useId();
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={`${name} is protected`}
        aria-describedby={reasonId}
        className="hit-area flex size-6.5 shrink-0 items-center justify-center rounded-control text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon icon={LockIcon} size={16} strokeWidth={1.8} aria-hidden />
        <span id={reasonId} hidden>
          {reason}
        </span>
      </TooltipTrigger>
      <TooltipContent side="left" className="max-w-56">
        {reason}
      </TooltipContent>
    </Tooltip>
  );
}
