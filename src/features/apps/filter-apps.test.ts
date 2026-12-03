import { describe, expect, test } from "vite-plus/test";

import type { RunningApp } from "@/lib/commands";

import { filterApps } from "./filter-apps";

function app(pid: number, name: string): RunningApp {
  return { pid, name, bundleId: null, icon: null, active: false, hidden: false };
}

const apps = [app(1, "Safari"), app(2, "Visual Studio Code"), app(3, "Notes")];

describe("filterApps", () => {
  test("returns every App for an empty or blank query", () => {
    expect(filterApps(apps, "")).toEqual(apps);
    expect(filterApps(apps, "   ")).toEqual(apps);
  });

  test("matches part of the name, ignoring case", () => {
    expect(filterApps(apps, "studio").map((a) => a.pid)).toEqual([2]);
    expect(filterApps(apps, "SAF").map((a) => a.pid)).toEqual([1]);
  });

  test("ignores surrounding spaces", () => {
    expect(filterApps(apps, "  notes ").map((a) => a.pid)).toEqual([3]);
  });

  test("returns nothing when no name matches", () => {
    expect(filterApps(apps, "xcode")).toEqual([]);
  });
});
