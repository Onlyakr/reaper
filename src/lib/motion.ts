/** DESIGN.md Motion: tab content cross-fades in 120 ms. */
export const TAB_FADE_MS = 120;

/** DESIGN.md Motion: the action bar slides up 8 px and fades in 150 ms, and reverses. */
export const ACTION_BAR_MS = 150;
export const ACTION_BAR_RISE_PX = 8;

/**
 * Whether a tab switch fades its content in. A switch that comes before the last fade could end
 * (⌘1 to ⌘3 held or pressed in a row) shows the content at once, so fades never pile up.
 */
export function shouldFadeTab(msSinceLastSwitch: number): boolean {
  return msSinceLastSwitch >= TAB_FADE_MS;
}

/**
 * DESIGN.md Components: the first tooltip opens after 200 ms with a 120 ms fade and scale; for
 * 500 ms after one was shown, the next one opens at once with no motion.
 */
export const TOOLTIP_DELAY_MS = 200;
export const TOOLTIP_GROUP_MS = 500;
