import { describe, expect, test } from "vite-plus/test";

import { cn } from "./utils";

describe("cn", () => {
  test("keeps a type size next to a text colour", () => {
    expect(cn("text-caption text-fg-muted")).toBe("text-caption text-fg-muted");
    expect(cn("text-title font-semibold text-fg", "text-heading")).toBe(
      "font-semibold text-fg text-heading",
    );
  });

  test("still lets a later colour or size win", () => {
    expect(cn("text-fg", "text-fg-muted")).toBe("text-fg-muted");
    expect(cn("text-body", "text-caption")).toBe("text-caption");
  });
});
