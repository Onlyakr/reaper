import type { EndOutcome } from "./commands";

export type EndAction = "Quit" | "Force Quit" | "Kill";

export interface OutcomeMessage {
  tone: "success" | "info" | "error";
  text: string;
}

const PAST: Record<EndAction, string> = {
  Quit: "Quit",
  "Force Quit": "Force quit",
  Kill: "Killed",
};

/** One toast line per outcome, following DESIGN.md copy: say what happened and what to do. */
export function outcomeMessage(
  action: EndAction,
  name: string,
  pid: number,
  outcome: EndOutcome,
): OutcomeMessage {
  const target = `${name} (PID ${pid})`;
  switch (outcome.kind) {
    case "ended":
      return { tone: "success", text: `${PAST[action]} ${target}` };
    case "endedAfterSigkill":
      return { tone: "success", text: `Killed ${target} with SIGKILL after the Grace Period` };
    case "refused":
      return {
        tone: "error",
        text: `Did not ${action.toLowerCase()} ${target}: ${outcome.reason}`,
      };
    case "cancelled":
      return { tone: "info", text: `Cancelled. ${target} is still running` };
    case "failed":
      return {
        tone: "error",
        text: `Could not ${action.toLowerCase()} ${target}: ${outcome.reason}`,
      };
  }
}
