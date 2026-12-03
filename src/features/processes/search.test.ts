import { describe, expect, test } from "vite-plus/test";
import type { ProcessInfo } from "@/lib/commands";
import { searchProcesses } from "./search";

function process(pid: number, name: string): ProcessInfo {
  return {
    pid,
    name,
    user: "me",
    uid: 501,
    cpu: 0,
    memory: 0,
    access: "own",
    protectedReason: null,
  };
}

const PROCESSES = [process(4821, "node"), process(88, "postgres"), process(1, "launchd")];

describe("searchProcesses", () => {
  test("an empty or blank query keeps every Process in order", () => {
    expect(searchProcesses(PROCESSES, "  ")).toEqual(PROCESSES);
  });

  test("matches the name ignoring case", () => {
    expect(searchProcesses(PROCESSES, "PostG").map((p) => p.pid)).toEqual([88]);
  });

  test("matches part of the PID", () => {
    expect(searchProcesses(PROCESSES, "48").map((p) => p.pid)).toEqual([4821]);
  });

  test("keeps the given order across name and PID matches", () => {
    expect(searchProcesses(PROCESSES, "1").map((p) => p.pid)).toEqual([4821, 1]);
    expect(searchProcesses(PROCESSES, "d").map((p) => p.pid)).toEqual([4821, 1]);
  });
});
