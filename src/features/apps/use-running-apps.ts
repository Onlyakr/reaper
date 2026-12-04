import { useCallback, useEffect, useState } from "react";

import { latestOnly } from "@/lib/latest-only";
import { listApps, onAppsChanged, type RunningApp } from "@/lib/commands";

const SKELETON_DELAY_MS = 150;

export interface RunningAppsState {
  apps: RunningApp[] | null;
  error: string | null;
  showSkeleton: boolean;
  refresh: () => void;
  removeApp: (pid: number) => void;
}

export function useRunningApps(): RunningAppsState {
  const [apps, setApps] = useState<RunningApp[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [latest] = useState(latestOnly);

  const refresh = useCallback(() => {
    void latest(
      listApps(),
      (next) => {
        setApps(next);
        setError(null);
      },
      (reason) => setError(String(reason)),
    );
  }, [latest]);

  useEffect(() => {
    refresh();
    const timer = window.setTimeout(() => setSlow(true), SKELETON_DELAY_MS);
    const unlisten = onAppsChanged(refresh);
    return () => {
      window.clearTimeout(timer);
      void unlisten.then((stop) => stop());
    };
  }, [refresh]);

  const removeApp = useCallback((pid: number) => {
    setApps((current) => current && current.filter((app) => app.pid !== pid));
  }, []);

  return {
    apps,
    error,
    showSkeleton: slow && apps === null && error === null,
    refresh,
    removeApp,
  };
}
