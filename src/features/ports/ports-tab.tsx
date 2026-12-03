import { useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listListeningPorts, type ListeningPort } from "@/lib/commands";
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

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 gap-2">
        <Input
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
          <ul>
            {visible.map((port) => (
              <PortRow key={`${port.pid}-${port.address}-${port.port}`} port={port} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function PortRow({ port }: { port: ListeningPort }) {
  return (
    <li className="flex h-9 items-center gap-3 border-b px-3 last:border-b-0">
      <span className="w-14 shrink-0 font-mono text-title font-medium tabular-nums">
        {port.port}
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-body leading-tight">{port.processName}</span>
        <span className="truncate font-mono text-caption leading-tight text-fg-muted">
          {port.address} · PID {port.pid}
        </span>
      </div>
    </li>
  );
}
