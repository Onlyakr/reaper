import { describe, expect, test } from "vite-plus/test";

import { TAB_FADE_MS, shouldFadeTab } from "./motion";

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
