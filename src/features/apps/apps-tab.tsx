import { useMemo, useRef, useState } from "react";

import { RollingNumber } from "@/components/rolling-number";
import { ConfirmDialog, type ConfirmRequest } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { BulkActionBar, RowCheckbox } from "@/features/bulk/bulk-action-bar";
import { APP, countOf, nameList } from "@/features/bulk/summarize-outcomes";
import { useBulkEnd, type BulkTarget } from "@/features/bulk/use-bulk-end";
import { useSelection } from "@/features/bulk/use-selection";
import { runEscape, useTabKeys } from "@/features/keyboard/use-keyboard";
import { useRowCursor, type RowCursorProps } from "@/features/keyboard/use-row-cursor";
import { copyPid } from "@/features/list/copy";
import { ListArea, ListError, ListMessage, Row, RowText, SkeletonRows } from "@/features/list/row";
import { RowActions } from "@/features/list/row-actions";
import { rowLabel } from "@/features/list/row-label";
import { SearchField, SearchRow } from "@/features/list/search-field";
import { StatusBar } from "@/features/list/status-bar";
import { StatusChip } from "@/features/list/status-chip";
import { TabIntro } from "@/features/list/tab-intro";
import type { ExitPhase } from "@/features/list/row-progress";
import { TAB_INTRO } from "@/features/list/tab-copy";
import { hasEnded, useRowExit } from "@/features/list/use-row-exit";
import { quitApp, type RunningApp } from "@/lib/commands";
import { playOutcomeSound } from "@/lib/sound";
import { toastOutcome } from "@/lib/toast-outcome";

import { filterApps } from "./filter-apps";
import { useRunningApps } from "./use-running-apps";

const FORCE_QUIT_RISK = "Closes it at once. Unsaved work is lost.";
const QUIT_OTHERS_RISK = "Asks every App you did not select to quit; each can ask to save first.";

const pidOf = (app: RunningApp) => app.pid;

export function AppsTab() {
  const { apps, error, showSkeleton, refresh, removeApp } = useRunningApps();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const visible = apps ? filterApps(apps, query) : [];
  const pids = useMemo(() => (apps ?? []).map((app) => app.pid), [apps]);
  const { selected, toggle, clear, selectAll } = useSelection(pids);
  const bulk = useBulkEnd();
  const chosen = (apps ?? []).filter((app) => selected.has(app.pid));
  const searchRef = useRef<HTMLInputElement>(null);
  const cursor = useRowCursor(visible.map((app) => app.pid));
  const activeApp = visible.find((app) => app.pid === cursor.active) ?? null;
  const rowExit = useRowExit(pidOf);
  const rows = rowExit.render(visible);
  const leave = (pid: number) => rowExit.exit(pid, visible, () => removeApp(pid));

  const end = (app: RunningApp, force: boolean) => {
    setPending((current) => new Set(current).add(app.pid));
    void quitApp(app.pid, force)
      .catch((reason: unknown) => ({ kind: "failed" as const, reason: String(reason) }))
      .then((outcome) => {
        toastOutcome(force ? "Force Quit" : "Quit", app.name, app.pid, outcome);
        playOutcomeSound(outcome);
        if (hasEnded(outcome)) leave(app.pid);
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
        if (hasEnded(outcome)) leave(target.pid);
      },
    });
  };

  const forceQuit = (app: RunningApp) =>
    setConfirm({
      title: `Force Quit ${app.name}?`,
      description: FORCE_QUIT_RISK,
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
    selectAll: () => selectAll(visible.filter((app) => !rowExit.phaseOf(app.pid)).map(pidOf)),
    end: () => {
      if (bulk.busy) return;
      if (chosen.length > 0) endAll(chosen, false);
      else if (activeApp && !pending.has(activeApp.pid) && !rowExit.phaseOf(activeApp.pid))
        end(activeApp, false);
    },
    forceEnd: () => {
      if (bulk.busy) return;
      if (chosen.length > 0) forceQuitSelected();
      else if (activeApp && !pending.has(activeApp.pid) && !rowExit.phaseOf(activeApp.pid))
        forceQuit(activeApp);
    },
    refresh,
    escape: () =>
      runEscape({
        query,
        setQuery,
        search: searchRef.current,
        selected: selected.size,
        clearSelection: clear,
      }),
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TabIntro
        title="Apps"
        count={
          apps ? (
            <>
              <RollingNumber value={apps.length} /> open
            </>
          ) : null
        }
      >
        {TAB_INTRO.apps}
      </TabIntro>
      <SearchRow>
        <SearchField
          ref={searchRef}
          value={query}
          onChange={setQuery}
          placeholder="Search Apps by name"
          label="Search Apps"
        />
      </SearchRow>
      {error && <ListError onRetry={refresh}>Could not list Apps: {error}</ListError>}
      <ListArea>
        {showSkeleton && <SkeletonRows label="Loading Apps" icon />}
        {apps && rows.length === 0 && (
          <ListMessage>
            {apps.length === 0
              ? "No Apps are open. Open an App and it shows up here."
              : `No App matches “${query.trim()}”. Esc clears the search.`}
          </ListMessage>
        )}
        {rows.length > 0 && (
          <ul aria-label="Open Apps" {...cursor.listProps}>
            {rows.map((app) => (
              <AppRow
                key={app.pid}
                app={app}
                cursorProps={cursor.rowProps(app.pid)}
                exit={rowExit.phaseOf(app.pid)}
                pending={pending.has(app.pid) || bulk.running.has(app.pid)}
                inBulk={bulk.running.has(app.pid)}
                selected={selected.has(app.pid)}
                onToggle={() => toggle(app.pid)}
                onQuit={() => end(app, false)}
                onForceQuit={() => forceQuit(app)}
              />
            ))}
          </ul>
        )}
      </ListArea>
      <BulkActionBar
        count={selected.size}
        busy={bulk.busy}
        onClear={clear}
        more={[
          {
            label: "Force Quit",
            risk: "Closes them at once. Unsaved work is lost.",
            keys: "alt+mod+backspace",
            onSelect: forceQuitSelected,
          },
          ...(chosen.length < (apps ?? []).length
            ? [{ label: "Quit all except selected", risk: QUIT_OTHERS_RISK, onSelect: quitOthers }]
            : []),
        ]}
      >
        <Button size="sm" variant="end" disabled={bulk.busy} onClick={() => endAll(chosen, false)}>
          {bulk.busy ? "Quitting…" : `Quit ${countOf(chosen.length, APP)}`}
        </Button>
      </BulkActionBar>
      <StatusBar />
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}

interface AppRowProps {
  app: RunningApp;
  cursorProps: RowCursorProps;
  exit: ExitPhase | null;
  pending: boolean;
  inBulk: boolean;
  selected: boolean;
  onToggle: () => void;
  onQuit: () => void;
  onForceQuit: () => void;
}

function AppRow({
  app,
  cursorProps,
  exit,
  pending,
  inBulk,
  selected,
  onToggle,
  onQuit,
  onForceQuit,
}: AppRowProps) {
  return (
    <Row
      cursorProps={cursorProps}
      pid={app.pid}
      label={rowLabel([
        app.name,
        app.active && "In front",
        app.hidden && "Hidden",
        `PID ${app.pid}`,
      ])}
      selected={selected}
      exit={exit}
    >
      <RowCheckbox name={app.name} checked={selected} selectable onToggle={onToggle} />
      <AppIcon app={app} />
      <RowText name={app.name}>
        {app.active && <StatusChip word="In front" />}
        {app.hidden && <StatusChip word="Hidden" />}
        <span className="truncate">PID {app.pid}</span>
      </RowText>
      <RowActions
        target={app.name}
        main={{
          label: "Quit",
          busyLabel: "Quitting…",
          accessibleName: `Quit ${app.name}`,
          busy: pending,
          inBulk,
          exit,
          onClick: onQuit,
        }}
        more={[
          {
            label: "Force Quit",
            risk: FORCE_QUIT_RISK,
            keys: "alt+mod+backspace",
            onSelect: onForceQuit,
          },
          copyPid(app.pid),
        ]}
      />
    </Row>
  );
}

function AppIcon({ app }: { app: RunningApp }) {
  if (app.icon) {
    return <img src={app.icon} alt="" draggable={false} className="size-7.5 shrink-0" />;
  }
  return (
    <span
      aria-hidden
      className="flex size-7.5 shrink-0 items-center justify-center rounded-control bg-muted text-body font-medium text-fg-muted"
    >
      {app.name.charAt(0).toLocaleUpperCase()}
    </span>
  );
}
