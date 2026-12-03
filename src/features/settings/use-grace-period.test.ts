import { describe, expect, test } from "vite-plus/test";

import { sigkillAfter } from "./use-grace-period";

describe("sigkillAfter", () => {
  test("uses the plural for several seconds", () => {
    expect(sigkillAfter(3)).toBe("SIGKILL after 3 seconds");
  });

  test("uses the singular for one second", () => {
    expect(sigkillAfter(1)).toBe("SIGKILL after 1 second");
  });
});
