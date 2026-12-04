import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { RollingNumber } from "@/components/rolling-number";
import { Button } from "@/components/ui/button";
import { listListeningPorts, type ListeningPort } from "@/lib/commands";
import { latestOnly } from "@/lib/latest-only";
import { ConfirmKill } from "@/features/kill/kill-confirm";
import { ACCESS_WORD } from "@/features/kill/access-word";
import { AccessChip, KillRowAction } from "@/features/kill/kill-row-action";
import { killRequestFor, useKill } from "@/features/kill/use-kill";
import { BulkKillControls } from "@/features/kill/bulk-kill-controls";
import { canSelectForKill, useBulkKill } from "@/features/kill/use-bulk-kill";
import { useKillTabKeys } from "@/features/kill/use-kill-tab-keys";
import { useRowCursor, type RowCursorProps } from "@/features/keyboard/use-row-cursor";
import { RowCheckbox } from "@/features/bulk/bulk-action-bar";
import { ListArea, ListError, ListMessage, Row, RowText } from "@/features/list/row";
import { rowLabel } from "@/features/list/row-label";
import { SearchField, SearchRow } from "@/features/list/search-field";
import { StatusBar } from "@/features/list/status-bar";
import { TabIntro } from "@/features/list/tab-intro";
import type { ExitPhase } from "@/features/list/row-progress";
import { TAB_INTRO } from "@/features/list/tab-copy";
import { useRowExit } from "@/features/list/use-row-exit";
import { searchPorts } from "./search";

type LoadState =
  | { status: "loading" }
  | { status: "loaded"; ports: ListeningPort[] }
  | { status: "failed"; reason: string };

const rowKey = (port: ListeningPort) => `${port.pid}-${port.address}-${port.port}`;

export function PortsTab() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [latest] = useState(latestOnly);

  const refresh = useCallback(
    () =>
      latest(
        listListeningPorts(),
        (ports) => setState({ status: "loaded", ports }),
        (error) => setState({ status: "failed", reason: String(error) }),
      ),
    [latest],
  );

  useEffect(() => {
    void refresh();
    const unlisten = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      if (focused) void refresh();
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, [refresh]);

  const ports = useMemo(() => (state.status === "loaded" ? state.ports : []), [state]);
  const visible = useMemo(() => searchPorts(ports, query), [ports, query]);

  const rowExit = useRowExit(rowKey);
  const rows = rowExit.render(visible);
  const onEnded = (pid: number) => rowExit.exit(pid, visible, refresh);
  const { confirming, killing, requestKill, cancel, kill } = useKill(refresh, onEnded);
  const killable = useMemo(
    () => ports.map((port) => ({ pid: port.pid, name: port.processName, access: port.access })),
    [ports],
  );
  const bulk = useBulkKill(killable, refresh, onEnded);
  const visibleKillable = useMemo(
    () => visible.map((port) => ({ pid: port.pid, name: port.processName, access: port.access })),
    [visible],
  );
  const searchRef = useRef<HTMLInputElement>(null);
  const cursor = useRowCursor(visible.map(rowKey));
  const activePort = visible.find((port) => rowKey(port) === cursor.active) ?? null;
  useKillTabKeys({
    searchRef,
    query,
    setQuery,
    move: cursor.move,
    visible: visibleKillable,
    active:
      activePort && !rowExit.phaseOf(activePort.pid)
        ? { ...activePort, name: activePort.processName }
        : null,
    bulk,
    killing,
    requestKill,
    refresh,
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <TabIntro
        title="Ports"
        count={
          state.status === "loaded" ? (
            <>
              <RollingNumber value={ports.length} /> listening
            </>
          ) : null
        }
      >
        {TAB_INTRO.ports}
      </TabIntro>
      <SearchRow>
        <SearchField
          ref={searchRef}
          value={query}
          onChange={setQuery}
          placeholder="Search by port or name"
          label="Search Ports"
        />
        <Button variant="secondary" onClick={() => void refresh()}>
          Refresh
        </Button>
      </SearchRow>
      {state.status === "failed" && (
        <ListError onRetry={() => void refresh()}>
          Could not list Listening Ports: {state.reason}
        </ListError>
      )}
      <ListArea>
        {state.status === "loaded" && rows.length === 0 && (
          <ListMessage>
            {ports.length === 0
              ? "Nothing is listening on a port. Start a dev server and it shows up here."
              : `No port or program matches “${query.trim()}”. Esc clears the search.`}
          </ListMessage>
        )}
        {rows.length > 0 && (
          <ul aria-label="Listening Ports" {...cursor.listProps}>
            {rows.map((port) => (
              <PortRow
                key={rowKey(port)}
                port={port}
                cursorProps={cursor.rowProps(rowKey(port))}
                exit={rowExit.phaseOf(port.pid)}
                killing={killing.has(port.pid) || bulk.running.has(port.pid)}
                inBulk={bulk.running.has(port.pid)}
                selected={bulk.selected.has(port.pid)}
                onToggle={() => bulk.toggle(port.pid)}
                onKill={() => requestKill(killRequestFor({ ...port, name: port.processName }))}
              />
            ))}
          </ul>
        )}
      </ListArea>
      <BulkKillControls bulk={bulk} />
      <StatusBar />
      <ConfirmKill request={confirming} onCancel={cancel} onConfirm={kill} />
    </div>
  );
}

function PortRow({
  port,
  cursorProps,
  exit,
  killing,
  inBulk,
  selected,
  onToggle,
  onKill,
}: {
  port: ListeningPort;
  cursorProps: RowCursorProps;
  exit: ExitPhase | null;
  killing: boolean;
  inBulk: boolean;
  selected: boolean;
  onToggle: () => void;
  onKill: () => void;
}) {
  const isProtected = port.access === "protected";
  return (
    <Row
      cursorProps={cursorProps}
      pid={port.pid}
      label={rowLabel([
        `${port.processName} on port ${port.port}`,
        ACCESS_WORD[port.access],
        port.address,
        `PID ${port.pid}`,
      ])}
      description={isProtected ? port.protectedReason : null}
      selected={selected}
      exit={exit}
    >
      <RowCheckbox
        name={`${port.processName} on port ${port.port}`}
        checked={selected}
        selectable={canSelectForKill(port)}
        onToggle={onToggle}
      />
      <span
        className={`w-14 shrink-0 font-mono in-data-[text-size=large]:w-16 text-title font-medium tabular-nums ${isProtected ? "text-fg-muted" : ""}`}
      >
        {port.port}
      </span>
      <RowText name={port.processName} dimmed={isProtected}>
        <AccessChip access={port.access} />
        <span className="min-w-0 truncate @max-[15em]:hidden">{port.address} ·</span>
        <span className="shrink-0">PID {port.pid}</span>
      </RowText>
      <KillRowAction
        name={port.processName}
        pid={port.pid}
        port={port.port}
        access={port.access}
        protectedReason={port.protectedReason}
        killing={killing}
        inBulk={inBulk}
        exit={exit}
        onKill={onKill}
      />
    </Row>
  );
}
