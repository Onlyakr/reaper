import { toast } from "sonner";

import type { EndOutcome } from "./commands";
import { outcomeMessage, type EndAction } from "./outcome-message";

/**
 * Toasts a single row's outcome when the screen does not already show it. A success shows
 * itself: the row disappears (DESIGN.md Rows and states, Outcome).
 */
export function toastOutcome(action: EndAction, name: string, pid: number, outcome: EndOutcome) {
  const { tone, text } = outcomeMessage(action, name, pid, outcome);
  if (tone === "error") toast.error(text);
  else if (tone === "info") toast(text);
}
