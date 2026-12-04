import type { UpdateCheck } from "@/lib/commands";

/** The privacy promise, said the same way in Settings, Welcome and Help (ADR 0005). */
export const UPDATE_PRIVACY =
  "Reaper only connects to GitHub to check for updates, and you can turn that off.";

export const UP_TO_DATE = "You're up to date";

export function availableTitle(version: string): string {
  return `Reaper ${version} is available`;
}

export function installingTitle(version: string): string {
  return `Installing Reaper ${version}…`;
}

export function checkFailed(reason: unknown): string {
  return `Could not check for updates: ${reasonText(reason)}`;
}

export function installFailed(reason: unknown): string {
  return `Could not install the update: ${reasonText(reason)}`;
}

/** Rust already prefixes its errors with what failed; say it once. */
function reasonText(reason: unknown): string {
  return String(reason).replace(/^could not (check for updates|install the update): /i, "");
}

/** What a check started by the user shows: the prompt, or that nothing is newer. */
export function onDemandOutcome(
  check: UpdateCheck,
): { kind: "prompt"; version: string } | { kind: "toast"; text: string } {
  return check.kind === "available"
    ? { kind: "prompt", version: check.version }
    : { kind: "toast", text: UP_TO_DATE };
}
