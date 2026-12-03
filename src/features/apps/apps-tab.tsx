import { useMemo, useRef, useState } from "react";

import { ConfirmDialog, type ConfirmRequest } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BulkActionBar, RowCheckbox } from "@/features/bulk/bulk-action-bar";
import { APP, countOf, nameList } from "@/features/bulk/summarize-outcomes";
import { useBulkEnd, type BulkTarget } from "@/features/bulk/use-bulk-end";
import { useSelection } from "@/features/bulk/use-selection";
import { useTabKeys } from "@/features/keyboard/use-keyboard";
import { ACTIVE_ROW, useRowCursor, type RowCursorProps } from "@/features/keyboard/use-row-cursor";
import { quitApp, type RunningApp } from "@/lib/commands";
import { toastOutcome } from "@/lib/toast-outcome";

import { filterApps } from "./filter-apps";
import { useRunningApps } from "./use-running-apps";

export function AppsTab() {
  const { apps, error, showSkeleton, refresh, removeApp } = useRunningApps();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const visible = apps ? filterApps(apps, query) : [];
  const pids = useMemo(() => (apps ?? []).map((app) => app.pid), [apps]);
  const { selected, toggle, clear } = useSelection(pids);
  const bulk = useBulkEnd();
  const chosen = (apps ?? []).filter((app) => selected.has(app.pid));
  const searchRef = useRef<HTMLInputElement>(null);
  const cursor = useRowCursor(visible.map((app) => app.pid));
  const activeApp = visible.find((app) => app.pid === cursor.active) ?? null;

  const end = (app: RunningApp, force: boolean) => {
    setPending((current) => new Set(current).add(app.pid));
    void quitApp(app.pid, force)
      .catch((reason: unknown) => ({ kind: "failed" as const, reason: String(reason) }))
      .then((outcome) => {
        toastOutcome(force ? "Force Quit" : "Quit", app.name, app.pid, outcome);
        if (outcome.kind === "ended") removeApp(app.pid);
      })
      .finally(() => {
        setPending((current) => {
          const next = new Set(current);
          next.delete(app.pid);
          return next;
        });
      });
  };

  const endAll = (targets: readonly BulkTarget[], force: boolean) => {
    clear();
    void bulk.run({
      action: force ? "Force Quit" : "Quit",
      noun: APP,
      targets,
      end: (target) => quitApp(target.pid, force),
      onEach: (target, outcome) => {
        if (outcome.kind === "ended") removeApp(target.pid);
      },
    });
  };

  const forceQuit = (app: RunningApp) =>
    setConfirm({
      title: `Force Quit ${app.name}?`,
      description: "Unsaved changes will be lost.",
      confirmLabel: "Force Quit",
      tone: "danger",
      onConfirm: () => end(app, true),
    });

  const forceQuitSelected = () => {
    const count = countOf(chosen.length, APP);
    setConfirm({
      title: `Force Quit ${count}?`,
      description: `Unsaved changes in ${nameList(chosen.map((app) => app.name))} will be lost.`,
      confirmLabel: `Force Quit ${count}`,
      tone: "danger",
      onConfirm: () => endAll(chosen, true),
    });
  };

  const quitOthers = () => {
    const others = (apps ?? []).filter((app) => !selected.has(app.pid));
    if (others.length === 0) return;
    const count = countOf(others.length, APP);
    setConfirm({
      title: `Quit ${count}?`,
      description: `Every App except ${nameList(chosen.map((app) => app.name))} is asked to quit. Apps with unsaved changes may ask to save first.`,
      confirmLabel: `Quit ${count}`,
      tone: "danger",
      onConfirm: () => endAll(others, false),
    });
  };

  useTabKeys({
    focusSearch: () => {
      searchRef.current?.focus();
      searchRef.current?.select();
    },
    move: cursor.move,
    toggleSelect: () => {
      if (activeApp) toggle(activeApp.pid);
    },
    end: () => {
      if (bulk.busy) return;
      if (chosen.length > 0) endAll(chosen, false);
      else if (activeApp && !pending.has(activeApp.pid)) end(activeApp, false);
    },
    forceEnd: () => {
      if (bulk.busy) return;
      if (chosen.length > 0) forceQuitSelected();
      else if (activeApp && !pending.has(activeApp.pid)) forceQuit(activeApp);
    },
    refresh,
    escape: () => {
      if (query !== "") setQuery("");
      else if (selected.size > 0) clear();
      else return false;
      return true;
    },
  });

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <Input
        ref={searchRef}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search Apps"
        aria-label="Search Apps"
        spellCheck={false}
        autoComplete="off"
        className="h-7 rounded-control bg-surface text-body md:text-body"
      />
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-body"
        >
          <span className="min-w-0 flex-1">Could not list Apps: {error}</span>
          <Button size="sm" variant="outline" onClick={refresh}>
            Retry
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-panel border bg-surface">
        {showSkeleton && <SkeletonRows />}
        {apps && visible.length === 0 && (
          <p className="px-3 py-2.5 text-body text-fg-muted">
            {apps.length === 0 ? "No running Apps" : "No Apps match your search"}
          </p>
        )}
        {visible.length > 0 && (
          <ul aria-label="Running Apps" {...cursor.listProps}>
            {visible.map((app) => (
              <AppRow
                key={app.pid}
                app={app}
                cursorProps={cursor.rowProps(app.pid)}
                pending={pending.has(app.pid) || bulk.running.has(app.pid)}
                selected={selected.has(app.pid)}
                onToggle={() => toggle(app.pid)}
                onQuit={() => end(app, false)}
                onForceQuit={() => forceQuit(app)}
              />
            ))}
          </ul>
        )}
      </div>
      <BulkActionBar count={selected.size} busy={bulk.busy} onClear={clear}>
        <Button
          size="xs"
          variant="ghost"
          disabled={bulk.busy || chosen.length === (apps ?? []).length}
          onClick={quitOthers}
        >
          Quit all except selected
        </Button>
        <Button
          size="xs"
          variant="ghost"
          disabled={bulk.busy}
          onClick={forceQuitSelected}
          className="text-danger hover:text-danger"
        >
          Force Quit
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={bulk.busy}
          onClick={() => endAll(chosen, false)}
        >
          {bulk.busy ? "Quitting…" : `Quit ${countOf(chosen.length, APP)}`}
        </Button>
      </BulkActionBar>
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}

interface AppRowProps {
  app: RunningApp;
  cursorProps: RowCursorProps;
  pending: boolean;
  selected: boolean;
  onToggle: () => void;
  onQuit: () => void;
  onForceQuit: () => void;
}

function AppRow({
  app,
  cursorProps,
  pending,
  selected,
  onToggle,
  onQuit,
  onForceQuit,
}: AppRowProps) {
  return (
    <li
      {...cursorProps}
      className={`group flex h-10 items-center gap-2.5 border-b px-3 last:border-b-0 ${ACTIVE_ROW} ${selected ? "bg-accent/10" : ""}`}
    >
      <RowCheckbox name={app.name} checked={selected} selectable onToggle={onToggle} />
      <AppIcon app={app} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className={app.hidden ? "truncate text-fg-muted" : "truncate"}>{app.name}</span>
          {app.active && (
            <span
              title="Frontmost App"
              aria-label="Frontmost"
              className="size-1.5 shrink-0 rounded-full bg-accent"
            />
          )}
          {app.hidden && <span className="shrink-0 text-caption text-fg-muted">Hidden</span>}
        </div>
        <div className="font-mono text-caption text-fg-muted">PID {app.pid}</div>
      </div>
      <div
        className={
          pending
            ? "flex shrink-0 items-center gap-1"
            : "flex shrink-0 items-center gap-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
        }
      >
        <Button
          size="xs"
          variant="ghost"
          disabled={pending}
          onClick={onForceQuit}
          aria-label={`Force Quit ${app.name}`}
          className="text-danger hover:text-danger"
        >
          Force Quit
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={pending}
          onClick={onQuit}
          aria-label={`Quit ${app.name}`}
        >
          {pending ? "Quitting…" : "Quit"}
        </Button>
      </div>
    </li>
  );
}

function AppIcon({ app }: { app: RunningApp }) {
  if (app.icon) {
    return <img src={app.icon} alt="" draggable={false} className="size-8 shrink-0" />;
  }
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-control bg-muted text-body font-medium text-fg-muted"
    >
      {app.name.charAt(0).toLocaleUpperCase()}
    </span>
  );
}

function SkeletonRows() {
  return (
    <div aria-busy aria-label="Loading Apps">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex h-10 items-center gap-2.5 border-b px-3 last:border-b-0">
          <Skeleton className="size-8 rounded-control" />
          <div className="flex flex-1 flex-col gap-1">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}
