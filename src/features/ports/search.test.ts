import { describe, expect, test } from "vite-plus/test";
import type { ListeningPort } from "@/lib/commands";
import { searchPorts } from "./search";

function port(value: number, processName: string, pid = 1): ListeningPort {
  return {
    port: value,
    address: "*",
    pid,
    processName,
    user: "me",
    uid: 501,
    access: "own",
    protectedReason: null,
  };
}

const PORTS = [
  port(5173, "node", 3),
  port(3000, "node", 2),
  port(5432, "postgres", 9),
  port(22, "sshd", 1),
];

describe("searchPorts", () => {
  test("sorts by port when the query is empty", () => {
    expect(searchPorts(PORTS, "  ").map((p) => p.port)).toEqual([22, 3000, 5173, 5432]);
  });

  test("matches a port number", () => {
    expect(searchPorts(PORTS, "517").map((p) => p.port)).toEqual([5173]);
  });

  test("matches a Process name, ignoring case", () => {
    expect(searchPorts(PORTS, "NODE").map((p) => p.port)).toEqual([3000, 5173]);
  });

  test("returns nothing when nothing matches", () => {
    expect(searchPorts(PORTS, "redis")).toEqual([]);
  });

  test("breaks port ties by PID", () => {
    expect(searchPorts([port(80, "b", 7), port(80, "a", 4)], "").map((p) => p.pid)).toEqual([4, 7]);
  });
});
