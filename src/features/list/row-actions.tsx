import { Icon, LockIcon, MoreIcon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** The labelled button a row always shows: Quit, Kill or Kill as admin…. */
export interface MainAction {
  label: string;
  busyLabel: string;
  /** Includes the Target, so VoiceOver says what it ends: "Quit Discord". */
  accessibleName: string;
  busy: boolean;
  onClick: () => void;
}

/** A rarer action in the row's More (⋯) menu. A risky one says what happens. */
export interface MoreAction {
  label: string;
  onSelect: () => void;
  risk?: string;
  keys?: string;
}

const MAIN_KEYS = "mod+backspace";

/** A row's actions, always visible: the main action and a More menu. */
export function RowActions({
  target,
  main,
  more,
}: {
  target: string;
  main: MainAction;
  more: readonly MoreAction[];
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              size="xs"
              variant="secondary"
              disabled={main.busy}
              onClick={main.onClick}
              aria-label={main.accessibleName}
              aria-keyshortcuts="Meta+Backspace"
            />
          }
        >
          {main.busy ? main.busyLabel : main.label}
        </TooltipTrigger>
        <TooltipContent>
          {main.accessibleName}
          <ShortcutKeys keys={MAIN_KEYS} />
        </TooltipContent>
      </Tooltip>
      <MoreMenu target={target} items={more} />
    </div>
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
                <Button size="icon-sm" variant="ghost" aria-label={`More actions for ${target}`} />
              }
            />
          }
        >
          <Icon icon={MoreIcon} strokeWidth={2} />
        </TooltipTrigger>
        <TooltipContent>More: {items.map((item) => item.label).join(", ")}</TooltipContent>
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

/** Where a Protected row's actions would be: a lock whose tooltip and name give the reason. */
export function ProtectedLock({ name, reason }: { name: string; reason: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={`${name} is protected: ${reason}`}
        className="hit-area flex size-6.5 shrink-0 items-center justify-center rounded-control text-fg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon icon={LockIcon} size={16} strokeWidth={1.8} aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="left" className="max-w-56">
        {reason}
      </TooltipContent>
    </Tooltip>
  );
}
