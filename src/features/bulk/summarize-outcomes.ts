import type { EndOutcome } from "@/lib/commands";
import { outcomeMessage, type EndAction } from "@/lib/outcome-message";

/** What one Target of a bulk action is called: "App" / "Apps", "Process" / "Processes". */
export interface Noun {
  one: string;
  many: string;
}

export const APP: Noun = { one: "App", many: "Apps" };
export const PROCESS: Noun = { one: "Process", many: "Processes" };

export interface BulkResult {
  name: string;
  pid: number;
  outcome: EndOutcome;
}

export interface OutcomeSummary {
  tone: "success" | "info" | "error";
  title: string;
  /** One line per Target that did not end, in the order they ran. */
  failures: string[];
}

const PAST: Record<EndAction, string> = {
  Quit: "Quit",
  "Force Quit": "Force quit",
  Kill: "Killed",
};

export function countOf(count: number, noun: Noun): string {
  return `${count} ${count === 1 ? noun.one : noun.many}`;
}

const DOING: Record<EndAction, string> = {
  Quit: "Quitting",
  "Force Quit": "Force quitting",
  Kill: "Killing",
};

/** What the live region says as a bulk end starts; its summary toast says how it went. */
export function bulkStartAnnouncement(action: EndAction, count: number, noun: Noun): string {
  return `${DOING[action]} ${countOf(count, noun)}…`;
}

function ended(outcome: EndOutcome): boolean {
  return outcome.kind === "ended" || outcome.kind === "endedAfterSigkill";
}

/** The one toast a bulk action shows: how many ended, and a line for each that did not. */
export function summarizeOutcomes(
  action: EndAction,
  noun: Noun,
  results: readonly BulkResult[],
): OutcomeSummary {
  const failures = results
    .filter((result) => !ended(result.outcome))
    .map((result) => outcomeMessage(action, result.name, result.pid, result.outcome).text);
  const total = results.length;
  const done = total - failures.length;

  if (failures.length === 0) {
    return { tone: "success", title: `${PAST[action]} ${countOf(total, noun)}`, failures };
  }
  const cancelledOnly = results.every(
    (result) => ended(result.outcome) || result.outcome.kind === "cancelled",
  );
  const title =
    done === 0
      ? `Could not ${action.toLowerCase()} ${countOf(total, noun)}`
      : `${PAST[action]} ${done} of ${countOf(total, noun)}`;
  return { tone: cancelledOnly ? "info" : "error", title, failures };
}

/** "Safari, Notes and 3 more": names for a confirm dialog, kept short. */
export function nameList(names: readonly string[], shown = 3): string {
  if (names.length <= shown) {
    if (names.length <= 1) return names.join("");
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }
  return `${names.slice(0, shown).join(", ")} and ${names.length - shown} more`;
}
