import { useMemo, useRef, useState } from "react";
import { RollingNumber } from "@/components/rolling-number";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ConfirmKill } from "@/features/kill/kill-confirm";
import { ACCESS_WORD } from "@/features/kill/access-word";
import { AccessChip, KillRowAction } from "@/features/kill/kill-row-action";
import { killRequestFor, useKill } from "@/features/kill/use-kill";
import { BulkKillControls } from "@/features/kill/bulk-kill-controls";
import { canSelectForKill, useBulkKill } from "@/features/kill/use-bulk-kill";
import { useKillTabKeys } from "@/features/kill/use-kill-tab-keys";
import { useRowCursor, type RowCursorProps } from "@/features/keyboard/use-row-cursor";
import { RowCheckbox } from "@/features/bulk/bulk-action-bar";
import { ListArea, ListError, ListMessage, Row, RowText, SkeletonRows } from "@/features/list/row";
import { rowLabel } from "@/features/list/row-label";
import { SearchField } from "@/features/list/search-field";
import { StatusBar } from "@/features/list/status-bar";
import { TabIntro } from "@/features/list/tab-intro";
import type { ExitPhase } from "@/features/list/row-progress";
import { TAB_INTRO } from "@/features/list/tab-copy";
import { useRowExit } from "@/features/list/use-row-exit";
import type { ProcessInfo, ProcessSort } from "@/lib/commands";
import { memoryParts } from "./format";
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

const COUNT: Record<ProcessSort, string> = {
  cpu: `top ${DEFAULT_LIMIT} by CPU`,
  memory: `top ${DEFAULT_LIMIT} by memory`,
  name: `first ${DEFAULT_LIMIT} by name`,
};

const pidOf = (process: ProcessInfo) => process.pid;

export function ProcessesTab() {
  const [sort, setSort] = useState<ProcessSort>("cpu");
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";
  const { processes, error, showSkeleton, refresh } = useProcesses(
    sort,
    searching ? SEARCH_LIMIT : DEFAULT_LIMIT,
  );

  const visible = useMemo(
    () => (searching ? searchProcesses(processes ?? [], query) : (processes ?? [])),
    [processes, query, searching],
  );
  const rowExit = useRowExit(pidOf);
  const onEnded = (pid: number) => rowExit.exit(pid, visible, refresh);
  const { confirming, killing, requestKill, cancel, kill } = useKill(refresh, onEnded);

  const killable = useMemo(() => processes ?? [], [processes]);
  const bulk = useBulkKill(killable, refresh, onEnded);

  const searchRef = useRef<HTMLInputElement>(null);
  const cursor = useRowCursor(visible.map(pidOf));
  const activeProcess = visible.find((process) => process.pid === cursor.active) ?? null;
  useKillTabKeys({
    searchRef,
    query,
    setQuery,
    move: cursor.move,
    visible,
    active: activeProcess && !rowExit.phaseOf(activeProcess.pid) ? activeProcess : null,
    bulk,
    killing,
    requestKill,
    refresh,
  });

  const count =
    processes === null ? null : searching ? (
      <>
        <RollingNumber value={visible.length} /> found
      </>
    ) : (
      COUNT[sort]
    );
  const roll = visible.length <= DEFAULT_LIMIT;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TabIntro title="Processes" count={count}>
        {TAB_INTRO.processes}
      </TabIntro>
      <div className="flex shrink-0 gap-2 px-4 pb-2">
        <SearchField
          ref={searchRef}
          value={query}
          onChange={setQuery}
          placeholder="Search by name or PID"
          label="Search Processes"
        />
        <Button variant="secondary" onClick={() => void refresh()}>
          Refresh
        </Button>
      </div>
      <SortControl value={sort} onChange={setSort} />
      {error !== null && (
        <ListError onRetry={() => void refresh()}>Could not list Processes: {error}</ListError>
      )}
      <ListArea>
        {showSkeleton && <SkeletonRows label="Loading Processes" />}
        {processes !== null && visible.length === 0 ? (
          <ListMessage>
            {processes.length === 0
              ? "No Processes to show. Press ⌘R to look again."
              : `No Process matches “${query.trim()}”. Esc clears the search.`}
          </ListMessage>
        ) : (
          <ul aria-label="Processes" {...cursor.listProps}>
            {rowExit.render(visible).map((process) => (
              <ProcessRow
                key={process.pid}
                process={process}
                cursorProps={cursor.rowProps(process.pid)}
                exit={rowExit.phaseOf(process.pid)}
                killing={killing.has(process.pid) || bulk.running.has(process.pid)}
                inBulk={bulk.running.has(process.pid)}
                roll={roll}
                selected={bulk.selected.has(process.pid)}
                onToggle={() => bulk.toggle(process.pid)}
                onKill={() => requestKill(killRequestFor(process))}
              />
            ))}
          </ul>
        )}
      </ListArea>
      <BulkKillControls bulk={bulk} />
      <StatusBar selected={bulk.selected.size} action="Kill" />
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
    <div className="flex shrink-0 items-center gap-2 px-4 pb-4">
      <span id="process-sort-label" className="text-caption text-fg-muted">
        Sort by
      </span>
      <SegmentedControl
        aria-labelledby="process-sort-label"
        value={value}
        onValueChange={onChange}
        options={SORTS}
      />
    </div>
  );
}

function ProcessRow({
  process,
  cursorProps,
  exit,
  killing,
  inBulk,
  roll,
  selected,
  onToggle,
  onKill,
}: {
  process: ProcessInfo;
  cursorProps: RowCursorProps;
  exit: ExitPhase | null;
  killing: boolean;
  inBulk: boolean;
  roll: boolean;
  selected: boolean;
  onToggle: () => void;
  onKill: () => void;
}) {
  const isProtected = process.access === "protected";
  const memory = memoryParts(process.memory);
  const user = process.user ?? (process.uid === null ? "unknown" : `uid ${process.uid}`);
  const cpu = `${Math.max(0, process.cpu).toFixed(1)}%`;
  return (
    <Row
      cursorProps={cursorProps}
      pid={process.pid}
      label={rowLabel([
        process.name,
        ACCESS_WORD[process.access],
        `PID ${process.pid}`,
        user,
        `CPU ${cpu}`,
        `memory ${memory.value.toFixed(memory.decimals)} ${memory.unit}`,
      ])}
      description={isProtected ? process.protectedReason : null}
      selected={selected}
      exit={exit}
    >
      <RowCheckbox
        name={`${process.name} (PID ${process.pid})`}
        checked={selected}
        selectable={canSelectForKill(process)}
        onToggle={onToggle}
      />
      <RowText name={process.name} dimmed={isProtected}>
        <AccessChip access={process.access} />
        <span className="truncate">
          PID {process.pid} · {user}
        </span>
      </RowText>
      <div className="flex w-16 shrink-0 flex-col in-data-[text-size=large]:w-18 items-end gap-1 font-mono text-caption leading-tight tabular-nums">
        <span className={isProtected ? "text-fg-muted" : ""}>
          <RollingNumber value={Math.max(0, process.cpu)} decimals={1} suffix="%" roll={roll} />
        </span>
        <span className="text-fg-muted">
          <RollingNumber
            value={memory.value}
            decimals={memory.decimals}
            suffix={` ${memory.unit}`}
            roll={roll}
          />
        </span>
      </div>
      <KillRowAction
        name={process.name}
        pid={process.pid}
        access={process.access}
        protectedReason={process.protectedReason}
        killing={killing}
        inBulk={inBulk}
        exit={exit}
        onKill={onKill}
      />
    </Row>
  );
}
