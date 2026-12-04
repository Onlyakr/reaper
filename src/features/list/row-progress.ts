/** How far a row's Target is through being ended: its buttons, then a mark while it runs, then a check. */
export type RowProgress = "idle" | "running" | "ended";

/** Where a row whose Target ended is on its way out: showing the check, then collapsing. */
export type ExitPhase = "ended" | "collapsing";

export function rowProgress(busy: boolean, exit: ExitPhase | null): RowProgress {
  if (exit !== null) return "ended";
  return busy ? "running" : "idle";
}

/** Long enough for the check to draw (120 ms delay + 240 ms) and be seen. */
const END_MARK_MS = 450;
/** DESIGN.md Motion: a row that ends fades and collapses in 150 ms. */
const ROW_EXIT_MS = 150;

/**
 * How long an ended row shows its check, then how long it collapses. Reduce Motion keeps the check
 * on screen (it is a status, not motion) but drops the collapse.
 */
export function exitTimings(reducedMotion: boolean) {
  return { mark: END_MARK_MS, collapse: reducedMotion ? 0 : ROW_EXIT_MS };
}

/** What the live region says as a row's Target is ended; nothing once the buttons are back. */
export function progressAnnouncement(
  progress: RowProgress,
  target: string,
  busyLabel: string,
): string | null {
  switch (progress) {
    case "running":
      return `${target}: ${busyLabel}`;
    case "ended":
      return `${target}: Ended`;
    case "idle":
      return null;
  }
}
