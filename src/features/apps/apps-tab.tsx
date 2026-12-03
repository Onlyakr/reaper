import { useState } from "react";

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
import { Skeleton } from "@/components/ui/skeleton";
import { quitApp, type RunningApp } from "@/lib/commands";
import { toastOutcome } from "@/lib/toast-outcome";

import { filterApps } from "./filter-apps";
import { useRunningApps } from "./use-running-apps";

export function AppsTab() {
  const { apps, error, showSkeleton, refresh, removeApp } = useRunningApps();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set());
  // The target outlives `forceOpen` so the dialog keeps its title while it fades out.
  const [forceTarget, setForceTarget] = useState<RunningApp | null>(null);
  const [forceOpen, setForceOpen] = useState(false);
  const visible = apps ? filterApps(apps, query) : [];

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

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <Input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setQuery("");
        }}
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
          <ul aria-label="Running Apps">
            {visible.map((app) => (
              <AppRow
                key={app.pid}
                app={app}
                pending={pending.has(app.pid)}
                onQuit={() => end(app, false)}
                onForceQuit={() => {
                  setForceTarget(app);
                  setForceOpen(true);
                }}
              />
            ))}
          </ul>
        )}
      </div>
      <ForceQuitDialog
        app={forceTarget}
        open={forceOpen}
        onCancel={() => setForceOpen(false)}
        onConfirm={(app) => {
          setForceOpen(false);
          end(app, true);
        }}
      />
    </div>
  );
}

interface AppRowProps {
  app: RunningApp;
  pending: boolean;
  onQuit: () => void;
  onForceQuit: () => void;
}

function AppRow({ app, pending, onQuit, onForceQuit }: AppRowProps) {
  return (
    <li className="group flex h-10 items-center gap-2.5 border-b px-3 last:border-b-0">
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

interface ForceQuitDialogProps {
  app: RunningApp | null;
  open: boolean;
  onCancel: () => void;
  onConfirm: (app: RunningApp) => void;
}

function ForceQuitDialog({ app, open, onCancel, onConfirm }: ForceQuitDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Force Quit {app?.name}?</AlertDialogTitle>
          <AlertDialogDescription>Unsaved changes will be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (app) onConfirm(app);
            }}
          >
            Force Quit
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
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
