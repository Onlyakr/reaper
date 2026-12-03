import { toast } from "sonner";

import type { EndOutcome } from "./commands";
import { outcomeMessage, type EndAction } from "./outcome-message";

export function toastOutcome(action: EndAction, name: string, pid: number, outcome: EndOutcome) {
  const { tone, text } = outcomeMessage(action, name, pid, outcome);
  if (tone === "success") toast.success(text);
  else if (tone === "error") toast.error(text);
  else toast(text);
}
