import { useEffect, useState } from "react";

import { onOpenSettings } from "@/lib/commands";

/** Settings opens from the tray menu, the header gear button, the command palette and ⌘, (keymap). */
export function useSettingsOpen() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const unlisten = onOpenSettings(() => setOpen(true));
    return () => {
      void unlisten.then((stop) => stop());
    };
  }, []);

  return [open, setOpen] as const;
}
