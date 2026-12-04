import { useEffect, useState } from "react";
import { toast } from "sonner";

import { getSettings, setWelcomeDone, type Settings } from "@/lib/commands";

/** Help and Welcome: Welcome opens on first launch until it is done; Help can show it again. */
export function useHelp() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  useEffect(() => {
    void getSettings().then(
      (loaded) => {
        setSettings(loaded);
        if (!loaded.welcomeDone) setWelcomeOpen(true);
      },
      () => undefined,
    );
  }, []);

  return {
    settings,
    setSettings,
    helpOpen,
    welcomeOpen: welcomeOpen && settings !== null,
    setHelpOpen,
    /** Reads the settings again, since the shortcut may have changed in Settings. */
    openHelp: () => {
      setHelpOpen(true);
      void getSettings().then(setSettings, () => undefined);
    },
    showWelcome: () => {
      setHelpOpen(false);
      setWelcomeOpen(true);
    },
    finishWelcome: () => {
      setWelcomeOpen(false);
      if (settings?.welcomeDone) return;
      void setWelcomeDone(true).then(setSettings, (reason: unknown) =>
        toast.error(`Could not save that the welcome is done: ${String(reason)}`),
      );
    },
  };
}
