import { describe, expect, test } from "vite-plus/test";

import { GROUP_LIMIT, MATCH, matchRank, searchPalette, type Searchable } from "./rank";

const app = (name: string, pid: number) => ({ name, pid });
const port = (name: string, value: number, pid: number) => ({ name, port: value, pid });

describe("matchRank", () => {
  test("an exact port beats an exact PID, which beats any name match", () => {
    expect(matchRank("3000", port("node", 3000, 41))).toBe(MATCH.exactPort);
    expect(matchRank("41", port("node", 3000, 41))).toBe(MATCH.exactPid);
    expect(matchRank("no", port("node", 3000, 41))).toBe(MATCH.namePrefix);
    expect(matchRank("de", port("node", 3000, 41))).toBe(MATCH.nameContains);
    expect(matchRank("300", port("node", 3000, 41))).toBe(MATCH.numberContains);
  });

  test("ignores case and surrounding space", () => {
    expect(matchRank("  DIS ", app("Discord", 812))).toBe(MATCH.namePrefix);
  });

  test("does not match what is not there", () => {
    expect(matchRank("zoom", app("Discord", 812))).toBeNull();
    expect(matchRank("9", { name: "Settings" })).toBeNull();
  });
});

describe("searchPalette", () => {
  const groups = (items: Record<string, readonly Searchable[]>) =>
    (["apps", "ports", "processes", "commands"] as const).map((key) => ({
      key,
      items: items[key] ?? [],
    }));

  test("orders a group by match, keeping the given order for ties", () => {
    const result = searchPalette(
      "code",
      groups({ apps: [app("Xcode", 1), app("Code", 2), app("Code Helper", 3)] }),
    );
    expect(result).toEqual([
      { key: "apps", items: [app("Code", 2), app("Code Helper", 3), app("Xcode", 1)] },
    ]);
  });

  test("an exact port moves Listening Ports above Apps", () => {
    const result = searchPalette(
      "3000",
      groups({
        apps: [app("App 3000", 7)],
        ports: [port("node", 3000, 41), port("ruby", 30001, 42)],
        processes: [app("node", 41)],
      }),
    );
    expect(result.map((group) => group.key)).toEqual(["ports", "apps"]);
    expect(result[0].items).toEqual([port("node", 3000, 41), port("ruby", 30001, 42)]);
  });

  test("keeps Apps, Listening Ports, Processes, Commands when the best matches tie", () => {
    const result = searchPalette(
      "s",
      groups({
        commands: [{ name: "Settings" }],
        processes: [app("sshd", 9)],
        apps: [app("Safari", 1)],
        ports: [port("syslogd", 514, 3)],
      }),
    );
    expect(result.map((group) => group.key)).toEqual(["apps", "ports", "processes", "commands"]);
  });

  test("with no query, shows everything but Processes", () => {
    const result = searchPalette(
      " ",
      groups({
        apps: [app("Safari", 1)],
        processes: [app("sshd", 9)],
        commands: [{ name: "Help" }],
      }),
    );
    expect(result.map((group) => group.key)).toEqual(["apps", "commands"]);
  });

  test("caps each group and drops groups with no match", () => {
    const many = Array.from({ length: 20 }, (_, index) => app(`node ${index}`, index));
    const result = searchPalette("node", groups({ processes: many, apps: [app("Safari", 1)] }));
    expect(result).toHaveLength(1);
    expect(result[0].items).toHaveLength(GROUP_LIMIT.processes);
  });
});
