import { describe, expect, it } from "vite-plus/test";

import { checkFailed, installFailed, onDemandOutcome } from "./update-copy";

describe("onDemandOutcome", () => {
  it("prompts for an available update", () => {
    expect(
      onDemandOutcome({ kind: "available", version: "0.3.0", currentVersion: "0.2.0" }),
    ).toEqual({ kind: "prompt", version: "0.3.0" });
  });

  it("says you're up to date otherwise", () => {
    expect(onDemandOutcome({ kind: "upToDate" })).toEqual({
      kind: "toast",
      text: "You're up to date",
    });
  });
});

describe("failure copy", () => {
  it("does not repeat the prefix Rust already added", () => {
    expect(checkFailed("could not check for updates: error sending request")).toBe(
      "Could not check for updates: error sending request",
    );
    expect(installFailed("could not install the update: signature mismatch")).toBe(
      "Could not install the update: signature mismatch",
    );
  });

  it("keeps a reason that has no prefix", () => {
    expect(installFailed("Reaper 0.3.0 is no longer the update on offer")).toBe(
      "Could not install the update: Reaper 0.3.0 is no longer the update on offer",
    );
  });
});
