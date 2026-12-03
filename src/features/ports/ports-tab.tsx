import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TooltipProvider } from "@/components/ui/tooltip";
import { listListeningPorts, type ListeningPort } from "@/lib/commands";
import { ConfirmKill } from "@/features/kill/kill-confirm";
import { KillRowAction } from "@/features/kill/kill-row-action";
import { killRequestFor, useKill } from "@/features/kill/use-kill";
import { BulkKillControls } from "@/features/kill/bulk-kill-controls";
import { canSelectForKill, useBulkKill } from "@/features/kill/use-bulk-kill";
import { useKillTabKeys } from "@/features/kill/use-kill-tab-keys";
import { ACTIVE_ROW, useRowCursor, type RowCursorProps } from "@/features/keyboard/use-row-cursor";
import { RowCheckbox } from "@/features/bulk/bulk-action-bar";
import { searchPorts } from "./search";

type LoadState =
  | { status: "loading" }
  | { status: "loaded"; ports: ListeningPort[] }
  | { status: "failed"; reason: string };

export function PortsTab() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [query, setQuery] = useState("");

  const refresh = useCallback(() => {
    listListeningPorts().then(
      (ports) => setState({ status: "loaded", ports }),
      (error: unknown) => setState({ status: "failed", reason: String(error) }),
    );
  }, []);

  useEffect(() => {
    refresh();
    const unlisten = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      if (focused) refresh();
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, [refresh]);

  const ports = useMemo(() => (state.status === "loaded" ? state.ports : []), [state]);
  const visible = useMemo(() => searchPorts(ports, query), [ports, query]);

  const { confirming, killing, requestKill, cancel, kill } = useKill(refresh);
  const killable = useMemo(
    () => ports.map((port) => ({ pid: port.pid, name: port.processName, access: port.access })),
    [ports],
  );
  const bulk = useBulkKill(killable, refresh);
  const searchRef = useRef<HTMLInputElement>(null);
  const rowKey = (port: ListeningPort) => `${port.pid}-${port.address}-${port.port}`;
  const cursor = useRowCursor(visible.map(rowKey));
  const activePort = visible.find((port) => rowKey(port) === cursor.active) ?? null;
  useKillTabKeys({
    searchRef,
    query,
    setQuery,
    move: cursor.move,
    active: activePort && { ...activePort, name: activePort.processName },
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
          placeholder="Search by port or process"
          aria-label="Search listening ports"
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
      {state.status === "failed" && (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-3 rounded-control border border-danger/40 px-3 py-2 text-body text-danger"
        >
          <span className="min-w-0 truncate">Could not list listening ports: {state.reason}</span>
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
        {state.status === "loaded" && visible.length === 0 ? (
          <p className="flex h-full items-center justify-center text-body text-fg-muted">
            {ports.length === 0 ? "No listening ports" : "No matches"}
          </p>
        ) : (
          <TooltipProvider delay={300}>
            <ul aria-label="Listening ports" {...cursor.listProps}>
              {visible.map((port) => (
                <PortRow
                  key={rowKey(port)}
                  port={port}
                  cursorProps={cursor.rowProps(rowKey(port))}
                  killing={killing.has(port.pid) || bulk.running.has(port.pid)}
                  selected={bulk.selected.has(port.pid)}
                  onToggle={() => bulk.toggle(port.pid)}
                  onKill={() => requestKill(killRequestFor({ ...port, name: port.processName }))}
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

function PortRow({
  port,
  cursorProps,
  killing,
  selected,
  onToggle,
  onKill,
}: {
  cursorProps: RowCursorProps;
  port: ListeningPort;
  killing: boolean;
  selected: boolean;
  onToggle: () => void;
  onKill: () => void;
}) {
  const isProtected = port.access === "protected";
  return (
    <li
      {...cursorProps}
      className={`group flex h-9 items-center gap-3 border-b px-3 last:border-b-0 ${ACTIVE_ROW} ${selected ? "bg-accent/10" : ""}`}
    >
      <RowCheckbox
        name={`${port.processName} on port ${port.port}`}
        checked={selected}
        selectable={canSelectForKill(port)}
        onToggle={onToggle}
      />
      <span
        className={`w-14 shrink-0 font-mono text-title font-medium tabular-nums ${isProtected ? "text-fg-muted" : ""}`}
      >
        {port.port}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate text-body leading-tight ${isProtected ? "text-fg-muted" : ""}`}>
          {port.processName}
        </span>
        <span className="truncate font-mono text-caption leading-tight text-fg-muted">
          {port.address} · PID {port.pid}
        </span>
      </div>
      <KillRowAction
        name={port.processName}
        pid={port.pid}
        access={port.access}
        protectedReason={port.protectedReason}
        killing={killing}
        onKill={onKill}
      />
    </li>
  );
}
