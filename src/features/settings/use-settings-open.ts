import { useEffect, useState } from "react";

import { onOpenSettings } from "@/lib/commands";

/** Settings opens from the tray menu, the header gear button and ⌘,. */
export function useSettingsOpen() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const unlisten = onOpenSettings(() => setOpen(true));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey && !event.altKey && !event.ctrlKey && event.key === ",") {
        event.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      void unlisten.then((stop) => stop());
    };
  }, []);

  return [open, setOpen] as const;
}
