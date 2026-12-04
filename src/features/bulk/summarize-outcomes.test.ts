import { describe, expect, test } from "vite-plus/test";

import {
  APP,
  PROCESS,
  bulkStartAnnouncement,
  nameList,
  summarizeOutcomes,
  type BulkResult,
} from "./summarize-outcomes";

const ended = (name: string, pid: number): BulkResult => ({
  name,
  pid,
  outcome: { kind: "ended" },
});

describe("summarizeOutcomes", () => {
  test("counts every Target when all ended", () => {
    expect(
      summarizeOutcomes("Quit", APP, [ended("Safari", 1), ended("Notes", 2), ended("Mail", 3)]),
    ).toEqual({ tone: "success", title: "Quit 3 Apps", failures: [] });
  });

  test("uses the singular for one Target", () => {
    expect(summarizeOutcomes("Kill", PROCESS, [ended("node", 7)]).title).toBe("Killed 1 Process");
  });

  test("counts an end after SIGKILL as ended", () => {
    const summary = summarizeOutcomes("Kill", PROCESS, [
      ended("node", 1),
      { name: "python3", pid: 2, outcome: { kind: "endedAfterSigkill" } },
    ]);
    expect(summary).toEqual({ tone: "success", title: "Killed 2 Processes", failures: [] });
  });

  test("lists each failure with its reason, in order", () => {
    const summary = summarizeOutcomes("Kill", PROCESS, [
      { name: "node", pid: 1, outcome: { kind: "failed", reason: "permission denied" } },
      ended("python3", 2),
      { name: "ruby", pid: 3, outcome: { kind: "refused", reason: "Protected Process" } },
    ]);
    expect(summary).toEqual({
      tone: "error",
      title: "Killed 1 of 3 Processes",
      failures: [
        "Could not kill node (PID 1): permission denied",
        "Did not kill ruby (PID 3): Protected Process",
      ],
    });
  });

  test("says nothing ended when every Target failed", () => {
    const summary = summarizeOutcomes("Force Quit", APP, [
      { name: "Safari", pid: 1, outcome: { kind: "failed", reason: "gone" } },
    ]);
    expect(summary.tone).toBe("error");
    expect(summary.title).toBe("Could not force quit 1 App");
  });

  test("treats Apps that cancelled the Quit as info, not error", () => {
    const summary = summarizeOutcomes("Quit", APP, [
      ended("Safari", 1),
      { name: "Pages", pid: 2, outcome: { kind: "cancelled" } },
    ]);
    expect(summary.tone).toBe("info");
    expect(summary.title).toBe("Quit 1 of 2 Apps");
    expect(summary.failures).toEqual(["Cancelled. Pages (PID 2) is still running"]);
  });
});

describe("nameList", () => {
  test("joins up to three names", () => {
    expect(nameList([])).toBe("");
    expect(nameList(["node"])).toBe("node");
    expect(nameList(["node", "ruby"])).toBe("node and ruby");
    expect(nameList(["a", "b", "c"])).toBe("a, b and c");
  });

  test("shortens a long list", () => {
    expect(nameList(["a", "b", "c", "d", "e"])).toBe("a, b, c and 2 more");
  });
});

describe("bulkStartAnnouncement", () => {
  test("says the action and how many", () => {
    expect(bulkStartAnnouncement("Quit", 3, APP)).toBe("Quitting 3 Apps…");
    expect(bulkStartAnnouncement("Force Quit", 1, APP)).toBe("Force quitting 1 App…");
    expect(bulkStartAnnouncement("Kill", 2, PROCESS)).toBe("Killing 2 Processes…");
  });
});
