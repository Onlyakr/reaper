import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";

import { getSettings } from "@/lib/commands";

const DEFAULT_GRACE_SECS = 3;

/** "SIGKILL after 3 seconds", worded for the Grace Period the user set. */
export function sigkillAfter(secs: number): string {
  return `SIGKILL after ${secs} ${secs === 1 ? "second" : "seconds"}`;
}

/** The Grace Period from Settings, re-read when the window gains focus so a change shows at once. */
export function useGracePeriod(): number {
  const [secs, setSecs] = useState(DEFAULT_GRACE_SECS);
  useEffect(() => {
    const load = () => {
      getSettings().then(
        (settings) => setSecs(settings.gracePeriodSecs),
        () => {},
      );
    };
    load();
    const unlisten = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      if (focused) load();
    });
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);
  return secs;
}
