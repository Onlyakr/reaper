import { useCallback, useEffect, useMemo, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Icon, LockIcon, ShieldWarningIcon } from "@/components/icons";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { killProcess, listListeningPorts, type ListeningPort } from "@/lib/commands";
import { toastOutcome } from "@/lib/toast-outcome";
import { searchPorts } from "./search";

const NEEDS_ELEVATION = "Ending a Foreign Process needs Elevation, which arrives in v2.";

type LoadState =
  | { status: "loading" }
  | { status: "loaded"; ports: ListeningPort[] }
  | { status: "failed"; reason: string };

export function PortsTab() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [confirming, setConfirming] = useState<ListeningPort | null>(null);
  const [killing, setKilling] = useState<ReadonlySet<number>>(new Set());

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

  const kill = useCallback(
    (target: ListeningPort) => {
      const { pid, processName } = target;
      setConfirming(null);
      setKilling((current) => new Set(current).add(pid));
      void killProcess(pid)
        .catch((error: unknown) => ({ kind: "failed" as const, reason: String(error) }))
        .then((outcome) => {
          toastOutcome("Kill", processName, pid, outcome);
          setKilling((current) => {
            const next = new Set(current);
            next.delete(pid);
            return next;
          });
          refresh();
        });
    },
    [refresh],
  );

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
          <TooltipProvider delay={300}>
            <ul aria-label="Listening ports">
              {visible.map((port) => (
                <PortRow
                  key={`${port.pid}-${port.address}-${port.port}`}
                  port={port}
                  killing={killing.has(port.pid)}
                  onKill={() => setConfirming(port)}
                />
              ))}
            </ul>
          </TooltipProvider>
        )}
      </div>
      <ConfirmKill target={confirming} onCancel={() => setConfirming(null)} onConfirm={kill} />
    </div>
  );
}

function PortRow({
  port,
  killing,
  onKill,
}: {
  port: ListeningPort;
  killing: boolean;
  onKill: () => void;
}) {
  const isProtected = port.access === "protected";
  return (
    <li className="group flex h-9 items-center gap-3 border-b px-3 last:border-b-0">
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
      <RowAction port={port} killing={killing} onKill={onKill} />
    </li>
  );
}

function RowAction({
  port,
  killing,
  onKill,
}: {
  port: ListeningPort;
  killing: boolean;
  onKill: () => void;
}) {
  switch (port.access) {
    case "protected":
      return (
        <StatusHint
          icon={LockIcon}
          label="Protected"
          reason={port.protectedReason ?? "Protected Process"}
          className="text-fg-muted"
        />
      );
    case "foreign":
      return (
        <StatusHint
          icon={ShieldWarningIcon}
          label="Elevation in v2"
          reason={NEEDS_ELEVATION}
          className="text-warning"
        />
      );
    case "own":
      return (
        <Button
          variant="ghost"
          size="xs"
          disabled={killing}
          onClick={onKill}
          aria-label={`Kill ${port.processName} (PID ${port.pid})`}
          className={`shrink-0 rounded-control text-caption text-danger hover:bg-danger/10 hover:text-danger focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 ${killing ? "opacity-100" : "opacity-0"}`}
        >
          {killing ? "Killing…" : "Kill"}
        </Button>
      );
  }
}

function StatusHint({
  icon,
  label,
  reason,
  className,
}: {
  icon: typeof LockIcon;
  label: string;
  reason: string;
  className: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={`${label}: ${reason}`}
        className={`flex shrink-0 items-center gap-1 rounded-control px-1 text-caption outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
      >
        <Icon icon={icon} size={14} strokeWidth={1.8} aria-hidden />
        <span>{label}</span>
      </TooltipTrigger>
      <TooltipContent side="left" className="max-w-56 text-caption">
        {reason}
      </TooltipContent>
    </Tooltip>
  );
}

function ConfirmKill({
  target,
  onCancel,
  onConfirm,
}: {
  target: ListeningPort | null;
  onCancel: () => void;
  onConfirm: (target: ListeningPort) => void;
}) {
  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-title">
            Kill {target?.processName} (PID {target?.pid})?
          </AlertDialogTitle>
          <AlertDialogDescription className="text-body">
            It gets SIGTERM, then SIGKILL after 3 seconds.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Cancel</AlertDialogCancel>
          <AlertDialogAction
            size="sm"
            className="bg-danger text-white hover:bg-danger/90"
            onClick={() => {
              if (target) onConfirm(target);
            }}
          >
            Kill
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
