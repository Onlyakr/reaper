import { useCallback, useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listProcesses, type ProcessInfo, type ProcessSort } from "@/lib/commands";
import { latestOnly } from "@/lib/latest-only";

const SKELETON_DELAY_MS = 150;
const AUTO_REFRESH_MS = 5000;

export interface ProcessesState {
  processes: ProcessInfo[] | null;
  error: string | null;
  showSkeleton: boolean;
  refresh: () => Promise<void>;
}

/**
 * Lists Processes and keeps them fresh: on mount, on window focus, and every few seconds while
 * the page is visible. The Processes tab unmounts when hidden, which stops the timer.
 */
export function useProcesses(sort: ProcessSort, limit: number): ProcessesState {
  const [processes, setProcesses] = useState<ProcessInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [latest] = useState(latestOnly);

  const refresh = useCallback(
    () =>
      latest(
        listProcesses(sort, limit),
        (next) => {
          setProcesses(next);
          setError(null);
        },
        (reason) => setError(String(reason)),
      ),
    [latest, sort, limit],
  );

  useEffect(() => {
    void refresh();
    const unlisten = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      if (focused) void refresh();
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, AUTO_REFRESH_MS);
    return () => {
      window.clearInterval(timer);
      void unlisten.then((stop) => stop());
    };
  }, [refresh]);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SKELETON_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return {
    processes,
    error,
    showSkeleton: slow && processes === null && error === null,
    refresh,
  };
}
