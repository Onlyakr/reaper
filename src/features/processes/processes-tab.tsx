import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ConfirmKill } from "@/features/kill/kill-confirm";
import { KillRowAction } from "@/features/kill/kill-row-action";
import { killRequestFor, useKill } from "@/features/kill/use-kill";
import { BulkKillControls } from "@/features/kill/bulk-kill-controls";
import { canSelectForKill, useBulkKill } from "@/features/kill/use-bulk-kill";
import { useKillTabKeys } from "@/features/kill/use-kill-tab-keys";
import { ACTIVE_ROW, useRowCursor, type RowCursorProps } from "@/features/keyboard/use-row-cursor";
import { RowCheckbox } from "@/features/bulk/bulk-action-bar";
import type { ProcessInfo, ProcessSort } from "@/lib/commands";
import { formatCpu, formatMemory } from "./format";
import { searchProcesses } from "./search";
import { useProcesses } from "./use-processes";

const DEFAULT_LIMIT = 100;
/** A search looks past the top rows, so a quiet Process can still be found by name or PID. */
const SEARCH_LIMIT = 1000;

const SORTS: readonly { value: ProcessSort; label: string }[] = [
  { value: "cpu", label: "CPU" },
  { value: "memory", label: "Memory" },
  { value: "name", label: "Name" },
];

export function ProcessesTab() {
  const [sort, setSort] = useState<ProcessSort>("cpu");
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const { processes, error, showSkeleton, refresh } = useProcesses(
    sort,
    searching ? SEARCH_LIMIT : DEFAULT_LIMIT,
  );
  const { confirming, killing, requestKill, cancel, kill } = useKill(refresh);

  const killable = useMemo(() => processes ?? [], [processes]);
  const bulk = useBulkKill(killable, refresh);

  const visible = useMemo(
    () => (searching ? searchProcesses(processes ?? [], query) : (processes ?? [])),
    [processes, query, searching],
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const cursor = useRowCursor(visible.map((process) => process.pid));
  const activeProcess = visible.find((process) => process.pid === cursor.active) ?? null;
  useKillTabKeys({
    searchRef,
    query,
    setQuery,
    move: cursor.move,
    active: activeProcess,
    bulk,
    killing,
    requestKill,
    refresh,
  });

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 gap-2">
        <Input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name or PID"
          aria-label="Search processes"
          className="h-7 rounded-control bg-surface text-body md:text-body"
        />
        <Button
          variant="outline"
          size="sm"
          className="rounded-control text-body"
          onClick={() => refresh()}
        >
          Refresh
        </Button>
      </div>
      <SortControl value={sort} onChange={setSort} />
      {error !== null && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-3 rounded-control border border-danger/40 px-3 py-2 text-body text-danger"
        >
          <span className="min-w-0 truncate">Could not list processes: {error}</span>
          <Button
            variant="outline"
            size="sm"
            className="rounded-control text-body"
            onClick={() => refresh()}
          >
            Retry
          </Button>
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto rounded-panel border bg-surface">
        {showSkeleton && <SkeletonRows />}
        {processes !== null && visible.length === 0 ? (
          <p className="flex h-full items-center justify-center text-body text-fg-muted">
            {processes.length === 0 ? "No processes" : "No matches"}
          </p>
        ) : (
          <TooltipProvider delay={300}>
            <ul aria-label="Processes" {...cursor.listProps}>
              {visible.map((process) => (
                <ProcessRow
                  key={process.pid}
                  process={process}
                  cursorProps={cursor.rowProps(process.pid)}
                  killing={killing.has(process.pid) || bulk.running.has(process.pid)}
                  selected={bulk.selected.has(process.pid)}
                  onToggle={() => bulk.toggle(process.pid)}
                  onKill={() => requestKill(killRequestFor(process))}
                />
              ))}
            </ul>
          </TooltipProvider>
        )}
      </div>
      <BulkKillControls bulk={bulk} />
      <ConfirmKill request={confirming} onCancel={cancel} onConfirm={kill} />
    </div>
  );
}

function SortControl({
  value,
  onChange,
}: {
  value: ProcessSort;
  onChange: (sort: ProcessSort) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <span id="process-sort-label" className="text-caption text-fg-muted">
        Sort by
      </span>
      <div
        role="radiogroup"
        aria-labelledby="process-sort-label"
        className="inline-flex rounded-control bg-muted p-0.5"
      >
        {SORTS.map((option) => {
          const checked = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => onChange(option.value)}
              className={`h-5 rounded-[4px] px-2.5 text-caption font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent ${checked ? "bg-background text-fg shadow-sm" : "text-fg-muted hover:text-fg"}`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ProcessRow({
  process,
  cursorProps,
  killing,
  selected,
  onToggle,
  onKill,
}: {
  cursorProps: RowCursorProps;
  process: ProcessInfo;
  killing: boolean;
  selected: boolean;
  onToggle: () => void;
  onKill: () => void;
}) {
  const isProtected = process.access === "protected";
  const dimmed = isProtected ? "text-fg-muted" : "";
  return (
    <li
      {...cursorProps}
      className={`group flex h-9 items-center gap-3 border-b px-3 last:border-b-0 ${ACTIVE_ROW} ${selected ? "bg-accent/10" : ""}`}
    >
      <RowCheckbox
        name={`${process.name} (PID ${process.pid})`}
        checked={selected}
        selectable={canSelectForKill(process)}
        onToggle={onToggle}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate text-body leading-tight ${dimmed}`}>{process.name}</span>
        <span className="truncate font-mono text-caption leading-tight text-fg-muted">
          PID {process.pid} ·{" "}
          {process.user ?? (process.uid === null ? "unknown" : `uid ${process.uid}`)}
        </span>
      </div>
      <div className="flex w-16 shrink-0 flex-col items-end font-mono tabular-nums">
        <span className={`text-caption leading-tight ${dimmed}`}>{formatCpu(process.cpu)}</span>
        <span className="text-caption leading-tight text-fg-muted">
          {formatMemory(process.memory)}
        </span>
      </div>
      <KillRowAction
        name={process.name}
        pid={process.pid}
        access={process.access}
        protectedReason={process.protectedReason}
        killing={killing}
        onKill={onKill}
      />
    </li>
  );
}

function SkeletonRows() {
  return (
    <div aria-busy aria-label="Loading processes">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="flex h-9 items-center gap-3 border-b px-3 last:border-b-0">
          <div className="flex flex-1 flex-col gap-1">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-24" />
          </div>
          <Skeleton className="h-3 w-12" />
        </div>
      ))}
    </div>
  );
}
