import { describe, expect, test } from "vite-plus/test";

import { rowLabel } from "./row-label";

describe("rowLabel", () => {
  test("joins the facts in screen order", () => {
    expect(rowLabel(["Discord", "In front", "PID 4821"])).toBe("Discord, In front, PID 4821");
  });

  test("skips facts a row does not have", () => {
    expect(rowLabel(["Discord", false, null, undefined, "", "PID 4821"])).toBe("Discord, PID 4821");
  });
});
