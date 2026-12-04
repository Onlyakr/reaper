import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";

import { ConfirmDialog, type ConfirmRequest } from "@/components/confirm-dialog";
import {
  HelpIcon,
  Icon,
  LockIcon,
  ProcessesIcon,
  RefreshIcon,
  SettingsIcon,
  UpdateIcon,
} from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useRunningApps } from "@/features/apps/use-running-apps";
import { activeRowElement } from "@/features/keyboard/use-row-cursor";
import { ConfirmKill } from "@/features/kill/kill-confirm";
import { killRequestFor, useKill } from "@/features/kill/use-kill";
import { useProcesses } from "@/features/processes/use-processes";
import { markTextSize } from "@/features/settings/text-size";
import { markWindowMode } from "@/features/settings/window-mode";
import {
  listListeningPorts,
  quitApp,
  setMenuBarOnly,
  setSoundEffects,
  setTextSize,
  type EndOutcome,
  type ListeningPort,
  type RunningApp,
  type Settings,
} from "@/lib/commands";
import { outcomeMessage, type EndAction } from "@/lib/outcome-message";
import { playOutcomeSound } from "@/lib/sound";
import { cn } from "@/lib/utils";

import {
  FORCE_QUIT_RISK,
  GROUP_HEADING,
  actionsFor,
  appItem,
  commandItem,
  hasMainAction,
  itemLabel,
  mainLabel,
  portItem,
  processItem,
  type PaletteAction,
  type PaletteCommand,
  type PaletteEnders,
  type PaletteItem,
} from "./palette-items";
import { searchPalette } from "./rank";

/** A search looks past the top rows, as the Processes tab does. */
const PROCESS_LIMIT = 1000;

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: Settings | null;
  onSettingsChange: (settings: Settings) => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  /** Refreshes the active tab, so a Target ended from here leaves its list. */
  onRefresh: () => void;
  onShowWelcome: () => void;
  onCheckForUpdates: () => void;
}

/**
 * ⌘K: one search across Apps, Listening Ports, Processes and Commands. Return runs the result's
 * main action through the same paths as the rows (Kill and Force Quit confirm first); ⌘. lists
 * its other actions. Actions run once the palette has closed, so focus is back where it was
 * before a confirm opens.
 */
export function CommandPalette({
  open,
  onOpenChange,
  settings,
  onSettingsChange,
  onOpenSettings,
  onOpenHelp,
  onRefresh,
  onShowWelcome,
  onCheckForUpdates,
}: CommandPaletteProps) {
  const pending = useRef<(() => void) | null>(null);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  // What had focus as the palette opened, read before the palette moves focus into itself.
  const [opener, setOpener] = useState<{ open: boolean; element: Element | null }>({
    open: false,
    element: null,
  });
  if (opener.open !== open) {
    setOpener({ open, element: open ? document.activeElement : opener.element });
  }

  const onKillEnded = useCallback(
    (pid: number, outcome: EndOutcome, name: string) => {
      toastShown("Kill", name, pid, outcome);
      onRefresh();
    },
    [onRefresh],
  );
  const { confirming, requestKill, cancel, kill } = useKill(onRefresh, onKillEnded);

  const enders = useMemo<PaletteEnders>(() => {
    const quit = (app: RunningApp, force: boolean) =>
      void quitApp(app.pid, force)
        .catch((reason: unknown) => ({ kind: "failed" as const, reason: String(reason) }))
        .then((outcome) => {
          toastShown(force ? "Force Quit" : "Quit", app.name, app.pid, outcome);
          playOutcomeSound(outcome);
          onRefresh();
        });
    return {
      quit: (app) => quit(app, false),
      forceQuit: (app) =>
        setConfirm({
          title: `Force Quit ${app.name}?`,
          description: FORCE_QUIT_RISK,
          confirmLabel: "Force Quit",
          tone: "danger",
          onConfirm: () => quit(app, true),
        }),
      kill: (row) => requestKill(killRequestFor(row)),
    };
  }, [onRefresh, requestKill]);

  const commands = useMemo(
    () =>
      paletteCommands({
        settings,
        onSettingsChange,
        onOpenSettings,
        onOpenHelp,
        onRefresh,
        onShowWelcome,
        onCheckForUpdates,
      }),
    [
      settings,
      onSettingsChange,
      onOpenSettings,
      onOpenHelp,
      onRefresh,
      onShowWelcome,
      onCheckForUpdates,
    ],
  );

  const runAfterClose = (run: () => void) => {
    pending.current = run;
    onOpenChange(false);
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        onOpenChangeComplete={(isOpen) => {
          if (isOpen) return;
          const run = pending.current;
          pending.current = null;
          // A tick later, so the focus the palette gives back is in place first.
          if (run) window.setTimeout(run, 0);
        }}
      >
        <DialogContent
          showCloseButton={false}
          finalFocus={() => returnFocusTo(opener.element)}
          className="top-[12%] translate-y-0 overflow-hidden"
        >
          <DialogTitle className="sr-only">Commands</DialogTitle>
          <PaletteBody
            commands={commands}
            enders={enders}
            onRun={runAfterClose}
            onClose={() => onOpenChange(false)}
          />
        </DialogContent>
      </Dialog>
      <ConfirmKill request={confirming} onCancel={cancel} onConfirm={kill} />
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}

/** The search and its results. The dialog mounts it only while open, so it loads on open. */
function PaletteBody({
  commands,
  enders,
  onRun,
  onClose,
}: {
  commands: readonly PaletteCommand[];
  enders: PaletteEnders;
  onRun: (run: () => void) => void;
  onClose: () => void;
}) {
  const { apps } = useRunningApps();
  const { processes } = useProcesses("name", PROCESS_LIMIT);
  const ports = useListeningPorts();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("");
  /** The result whose actions are listed (⌘.), and the search to go back to. */
  const [more, setMore] = useState<{ item: PaletteItem; query: string } | null>(null);
  const [actionQuery, setActionQuery] = useState("");

  const groups = useMemo(
    () =>
      searchPalette(query, [
        { key: "apps", items: (apps ?? []).map(appItem) },
        { key: "ports", items: ports.map(portItem) },
        { key: "processes", items: (processes ?? []).map(processItem) },
        { key: "commands", items: commands.map(commandItem) },
      ]),
    [query, apps, ports, processes, commands],
  );
  const current = groups.flatMap((group) => group.items).find((item) => item.id === selected);

  const actions = more
    ? actionsFor(more.item, enders).filter((action) =>
        action.label.toLocaleLowerCase().includes(actionQuery.trim().toLocaleLowerCase()),
      )
    : [];

  const openMore = (item: PaletteItem | undefined) => {
    if (!item || item.kind === "command") return;
    setMore({ item, query });
    setActionQuery("");
    setSelected(actionValue(actionsFor(item, enders)[0]));
  };
  const back = () => {
    if (!more) return;
    setQuery(more.query);
    setSelected(more.item.id);
    setMore(null);
  };

  const runMain = (item: PaletteItem) => {
    if (hasMainAction(item)) onRun(actionsFor(item, enders)[0].run);
    else openMore(item);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.metaKey && event.key === ".") {
      event.preventDefault();
      if (more) back();
      else openMore(current);
      return;
    }
    if (!more) return;
    const empty = actionQuery === "";
    if (event.key === "Escape" || (event.key === "Backspace" && empty)) {
      // Esc steps back to the results first; the dialog closes on the next Esc.
      event.preventDefault();
      event.stopPropagation();
      back();
    }
  };

  return (
    <Command
      label="Commands"
      shouldFilter={false}
      loop
      value={selected}
      onValueChange={setSelected}
      onKeyDown={onKeyDown}
    >
      {/* One input for both pages, so focus stays in it when ⌘. lists the actions. */}
      <CommandInput
        value={more ? actionQuery : query}
        onValueChange={more ? setActionQuery : setQuery}
        placeholder={
          more ? `Actions for ${more.item.name}` : "Search Apps, Ports, Processes and commands"
        }
        aria-label={
          more
            ? `Actions for ${itemLabel(more.item)}`
            : "Search Apps, Listening Ports, Processes and commands"
        }
      />
      <CommandList>
        {more ? (
          <>
            <CommandEmpty>No action matches.</CommandEmpty>
            <CommandGroup heading={more.item.name}>
              {actions.map((action) => (
                <ActionOption
                  key={action.label}
                  action={action}
                  onSelect={() => onRun(action.run)}
                />
              ))}
            </CommandGroup>
          </>
        ) : (
          <>
            <CommandEmpty>No App, Port, Process or command matches “{query.trim()}”.</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.key} heading={GROUP_HEADING[group.key]}>
                {group.items.map((item) => (
                  <ResultOption key={item.id} item={item} onSelect={() => runMain(item)} />
                ))}
              </CommandGroup>
            ))}
          </>
        )}
      </CommandList>
      <PaletteFooter
        main={more ? "Run" : current ? mainLabel(current) : null}
        canOpenMore={!more && current !== undefined && current.kind !== "command"}
        onEscape={more ? back : onClose}
        escapeLabel={more ? "Back" : "Close"}
      />
    </Command>
  );
}

function useListeningPorts(): ListeningPort[] {
  const [ports, setPorts] = useState<ListeningPort[]>([]);
  useEffect(() => {
    let live = true;
    listListeningPorts().then(
      (next) => {
        if (live) setPorts(next.toSorted((a, b) => a.port - b.port || a.pid - b.pid));
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);
  return ports;
}

function ResultOption({ item, onSelect }: { item: PaletteItem; onSelect: () => void }) {
  const isProtected = !hasMainAction(item);
  return (
    <CommandItem value={item.id} onSelect={onSelect} aria-label={itemLabel(item)}>
      <ResultIcon item={item} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("truncate font-medium", isProtected && "text-fg-muted")}>
          {item.name}
        </span>
        <ResultMeta item={item} />
      </span>
      <span aria-hidden className="flex shrink-0 items-center gap-1.5 text-caption text-fg-muted">
        {item.kind === "command" ? (
          item.command.keys && <ShortcutKeys keys={item.command.keys} />
        ) : (
          <>
            {isProtected && <Icon icon={LockIcon} size={14} strokeWidth={1.8} />}
            {mainLabel(item)}
          </>
        )}
      </span>
    </CommandItem>
  );
}

function ResultIcon({ item }: { item: PaletteItem }) {
  const box = "flex size-6 shrink-0 items-center justify-center text-fg-muted";
  switch (item.kind) {
    case "app":
      return item.app.icon ? (
        <img src={item.app.icon} alt="" draggable={false} className="size-6 shrink-0" />
      ) : (
        <span aria-hidden className={cn(box, "rounded-control bg-muted text-caption font-medium")}>
          {item.name.charAt(0).toLocaleUpperCase()}
        </span>
      );
    case "port":
      return (
        <span
          aria-hidden
          className="w-12 shrink-0 font-mono text-body font-medium text-fg tabular-nums"
        >
          {item.port}
        </span>
      );
    case "process":
      return (
        <span aria-hidden className={box}>
          <Icon icon={ProcessesIcon} size={16} strokeWidth={1.8} />
        </span>
      );
    case "command":
      return (
        <span aria-hidden className={box}>
          <Icon icon={COMMAND_ICON[item.command.id] ?? SettingsIcon} size={16} strokeWidth={1.8} />
        </span>
      );
  }
}

function ResultMeta({ item }: { item: PaletteItem }) {
  if (item.kind === "command") return null;
  const parts =
    item.kind === "app"
      ? [`PID ${item.pid}`]
      : item.kind === "port"
        ? [item.row.address, `PID ${item.pid}`]
        : [`PID ${item.pid}`, item.row.user ?? "unknown"];
  return (
    <span className="truncate font-mono text-caption text-fg-muted tabular-nums">
      {parts.join(" · ")}
    </span>
  );
}

const actionValue = (action: PaletteAction) => `action-${action.label}`;

function ActionOption({ action, onSelect }: { action: PaletteAction; onSelect: () => void }) {
  return (
    <CommandItem
      value={actionValue(action)}
      onSelect={onSelect}
      className={cn(action.risk && "h-auto py-2")}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("font-medium", action.risk && "text-danger")}>{action.label}</span>
        {action.risk && <span className="text-caption text-fg-muted">{action.risk}</span>}
      </span>
    </CommandItem>
  );
}

/** What the keys do right now. No rule above it: space sets it apart (DESIGN.md). */
function PaletteFooter({
  main,
  canOpenMore,
  onEscape,
  escapeLabel,
}: {
  main: string | null;
  canOpenMore: boolean;
  onEscape: () => void;
  escapeLabel: string;
}) {
  return (
    <div className="flex h-10 shrink-0 items-center justify-end gap-4 px-4 text-caption text-fg-muted">
      {main !== null && (
        <span className="flex items-center gap-1.5">
          {main}
          <ShortcutKeys keys="enter" />
        </span>
      )}
      {canOpenMore && (
        <span className="flex items-center gap-1.5">
          More actions
          <ShortcutKeys keys="mod+period" />
        </span>
      )}
      <button
        type="button"
        tabIndex={-1}
        onClick={onEscape}
        className="flex items-center gap-1.5 outline-none"
      >
        {escapeLabel}
        <ShortcutKeys keys="escape" />
      </button>
    </div>
  );
}

const COMMAND_ICON: Record<string, typeof SettingsIcon> = {
  settings: SettingsIcon,
  help: HelpIcon,
  refresh: RefreshIcon,
  "check-for-updates": UpdateIcon,
};

/** Commands that are not about a Target. Settings flip at once and say so. */
function paletteCommands({
  settings,
  onSettingsChange,
  onOpenSettings,
  onOpenHelp,
  onRefresh,
  onShowWelcome,
  onCheckForUpdates,
}: Omit<CommandPaletteProps, "open" | "onOpenChange">): PaletteCommand[] {
  const save = (change: Promise<Settings>, done: (next: Settings) => string) =>
    void change.then(
      (next) => {
        onSettingsChange(next);
        toast(done(next));
      },
      (reason: unknown) => toast.error(`Could not change the setting: ${String(reason)}`),
    );
  const list: PaletteCommand[] = [
    { id: "settings", name: "Settings", keys: "mod+comma", run: onOpenSettings },
    { id: "help", name: "Help", keys: ["?"], run: onOpenHelp },
    { id: "refresh", name: "Refresh", keys: "mod+r", run: onRefresh },
  ];
  if (settings !== null) {
    const large = settings.textSize === "large";
    const sound = settings.soundEffects;
    const menuBar = settings.menuBarOnly;
    list.push(
      {
        id: "text-size",
        name: `Text size: ${large ? "Default" : "Large"}`,
        run: () =>
          save(setTextSize(large ? "default" : "large"), (next) => {
            markTextSize(next.textSize);
            return `Text size is ${next.textSize === "large" ? "Large" : "Default"}`;
          }),
      },
      {
        id: "sound-effects",
        name: `Sound effects: ${sound ? "Off" : "On"}`,
        run: () =>
          save(setSoundEffects(!sound), (next) =>
            next.soundEffects ? "Sound effects are on" : "Sound effects are off",
          ),
      },
      {
        id: "menu-bar-only",
        name: `Menu bar only: ${menuBar ? "Off" : "On"}`,
        run: () =>
          save(setMenuBarOnly(!menuBar), (next) => {
            markWindowMode(next.menuBarOnly);
            return next.menuBarOnly
              ? "Reaper now shows in the menu bar only"
              : "Reaper now shows in the Dock";
          }),
      },
    );
  }
  list.push(
    { id: "check-for-updates", name: "Check for Updates…", run: onCheckForUpdates },
    { id: "welcome", name: "Show welcome", run: onShowWelcome },
  );
  return list;
}

/** A Target ended from the palette has no row in view to vanish, so even a success toasts. */
function toastShown(action: EndAction, name: string, pid: number, outcome: EndOutcome) {
  const { tone, text } = outcomeMessage(action, name, pid, outcome);
  if (tone === "error") toast.error(text);
  else toast(text);
}

function returnFocusTo(opener: Element | null): HTMLElement | true {
  if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
    return opener;
  }
  return activeRowElement() ?? true;
}
