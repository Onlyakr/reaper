import { useCallback, useEffect } from "react";
import { toast } from "sonner";

import {
  checkForUpdate,
  installUpdate,
  onCheckForUpdates,
  onUpdateAvailable,
} from "@/lib/commands";

import {
  UP_TO_DATE,
  availableTitle,
  checkFailed,
  installFailed,
  installingTitle,
  onDemandOutcome,
} from "./update-copy";

/**
 * One toast id, so a later check or the install replaces the prompt instead of stacking. Sonner
 * merges an update into the toast with that id, so the prompt's buttons are cleared each time.
 */
const UPDATE_TOAST = "update";
const REPLACE = {
  id: UPDATE_TOAST,
  description: undefined,
  action: undefined,
  cancel: undefined,
  duration: undefined,
};

/** The quiet prompt: it stays until answered, and Later only closes it. */
function prompt(version: string) {
  toast(availableTitle(version), {
    id: UPDATE_TOAST,
    duration: Number.POSITIVE_INFINITY,
    description: "Reaper restarts to finish.",
    action: {
      label: "Install and Restart",
      onClick: (event) => {
        // Keeps the toast, which turns into the install's progress.
        event.preventDefault();
        install(version);
      },
    },
    cancel: { label: "Later", onClick: () => undefined },
  });
}

function install(version: string) {
  toast.loading(installingTitle(version), { ...REPLACE, duration: Number.POSITIVE_INFINITY });
  // On success Reaper restarts, so only a failure comes back.
  installUpdate(version).catch((reason: unknown) => toast.error(installFailed(reason), REPLACE));
}

/**
 * Updates in the UI: the prompt for an Update the daily check found, and Check for Updates…
 * from the menus (an event) or Commands (the returned function). Only a check the user asked
 * for says "You're up to date" or shows a failure.
 */
export function useUpdates(): () => void {
  const checkNow = useCallback(() => {
    checkForUpdate().then(
      (check) => {
        const outcome = onDemandOutcome(check);
        if (outcome.kind === "prompt") prompt(outcome.version);
        else toast(UP_TO_DATE, REPLACE);
      },
      (reason: unknown) => toast.error(checkFailed(reason), REPLACE),
    );
  }, []);

  useEffect(() => {
    const unlisten = [
      onUpdateAvailable((update) => prompt(update.version)),
      onCheckForUpdates(checkNow),
    ];
    return () => {
      for (const stop of unlisten) void stop.then((done) => done());
    };
  }, [checkNow]);

  return checkNow;
}
