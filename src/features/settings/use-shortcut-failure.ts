import { useEffect } from "react";
import { toast } from "sonner";

import { onShortcutFailed, shortcutStatus, type ShortcutStatus } from "@/lib/commands";

function report({ error }: ShortcutStatus) {
  if (error) toast.error(`Global shortcut off: ${error}.`, { id: "shortcut-failed" });
}

/** Toasts when the global shortcut could not be registered, at startup or later. */
export function useShortcutFailure() {
  useEffect(() => {
    const unlisten = onShortcutFailed(report);
    void shortcutStatus().then(report, () => undefined);
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);
}
