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
  /** Shown instead of `label` in a narrow list (`narrow-list`); menus keep `label`. */
  shortLabel?: string;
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

/** ⌘⌫ runs the main action at once; Return on the row opens the menu with it highlighted. */
const MAIN_KEYS = "mod+backspace";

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
              aria-keyshortcuts="Meta+Backspace"
              data-row-action="main"
            />
          }
        >
          {main.shortLabel === undefined ? (
            main.label
          ) : (
            <>
              <span className="narrow-list:hidden">{main.label}</span>
              <span className="hidden narrow-list:inline">{main.shortLabel}</span>
            </>
          )}
        </TooltipTrigger>
        <TooltipContent>
          {main.accessibleName}
          <ShortcutKeys keys={MAIN_KEYS} />
        </TooltipContent>
      </Tooltip>
      <MoreMenu
        label={`Actions for ${target}`}
        items={[{ label: main.label, keys: MAIN_KEYS, onSelect: main.onClick }, ...more]}
        rowMenu
      />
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

/**
 * The More (⋯) menu. On a row it lists the main action first, so Return on the row opens it with
 * that action highlighted (`rowMenu` marks it for `openRowMenu`); in the action bar it holds the
 * rarer bulk actions. A risky item says what happens.
 */
export function MoreMenu({
  label,
  items,
  rowMenu = false,
  disabled = false,
}: {
  /** The accessible name, with the Target: "Actions for Discord". */
  label: string;
  items: readonly MoreAction[];
  rowMenu?: boolean;
  disabled?: boolean;
}) {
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
                  disabled={disabled}
                  aria-label={label}
                  aria-keyshortcuts={rowMenu ? "Enter Meta+. ArrowRight" : undefined}
                  data-row-action={rowMenu ? "more" : undefined}
                />
              }
            />
          }
        >
          <Icon icon={MoreIcon} strokeWidth={2} />
        </TooltipTrigger>
        <TooltipContent>
          {rowMenu ? "Actions" : "More"}: {items.map((item) => item.label).join(", ")}
          {rowMenu && <ShortcutKeys keys="enter" />}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-64">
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
