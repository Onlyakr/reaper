import { describe, expect, test } from "vite-plus/test";

import { exitTimings, rowProgress } from "./row-progress";

describe("rowProgress", () => {
  test("shows the buttons while nothing runs", () => {
    expect(rowProgress(false, null)).toBe("idle");
  });

  test("shows the mark while the end runs", () => {
    expect(rowProgress(true, null)).toBe("running");
  });

  test("shows the check once the Target ended, through the collapse", () => {
    expect(rowProgress(false, "ended")).toBe("ended");
    expect(rowProgress(true, "collapsing")).toBe("ended");
  });
});

describe("exitTimings", () => {
  test("holds the check, then collapses in 150 ms", () => {
    expect(exitTimings(false)).toEqual({ mark: 450, collapse: 150 });
  });

  test("drops the collapse under Reduce Motion but keeps the check", () => {
    expect(exitTimings(true)).toEqual({ mark: 450, collapse: 0 });
  });
});
