import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vite-plus/test";

import { TAB_FADE_MS, TOOLTIP_DELAY_MS, TOOLTIP_GROUP_MS, shouldFadeTab } from "./motion";

describe("shouldFadeTab", () => {
  test("fades the first switch", () => {
    expect(shouldFadeTab(Number.POSITIVE_INFINITY)).toBe(true);
  });

  test("fades a switch that comes after the last fade ended", () => {
    expect(shouldFadeTab(TAB_FADE_MS)).toBe(true);
    expect(shouldFadeTab(800)).toBe(true);
  });

  test("shows the content at once when switches come faster than the fade", () => {
    expect(shouldFadeTab(0)).toBe(false);
    expect(shouldFadeTab(TAB_FADE_MS - 1)).toBe(false);
  });
});

describe("tooltips (DESIGN.md Components)", () => {
  test("the first opens after 350 ms; a shown one keeps the group open for 500 ms", () => {
    expect(TOOLTIP_DELAY_MS).toBe(350);
    expect(TOOLTIP_GROUP_MS).toBe(500);
  });

  test("the popup fades and scales from 0.96 in 120 ms, and shows at once inside the group", () => {
    const tooltip = readFileSync(
      fileURLToPath(new URL("../components/ui/tooltip.tsx", import.meta.url)),
      "utf8",
    );
    for (const token of [
      "duration-120",
      "ease-out",
      "data-starting-style:scale-96",
      "data-starting-style:opacity-0",
      "data-instant:transition-none",
      "motion-reduce:transition-none",
    ]) {
      expect(tooltip).toContain(token);
    }
  });
});
