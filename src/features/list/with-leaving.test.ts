import { describe, expect, test } from "vite-plus/test";

import { withLeaving } from "./with-leaving";

const key = (row: { pid: number }) => row.pid;

describe("withLeaving", () => {
  test("keeps a leaving row that is still listed once", () => {
    const rows = [{ pid: 1 }, { pid: 2 }];
    expect(withLeaving(rows, [{ row: { pid: 2 }, index: 1 }], key)).toEqual(rows);
  });

  test("puts a row a refresh dropped back at its old index", () => {
    const rows = [{ pid: 1 }, { pid: 3 }];
    expect(withLeaving(rows, [{ row: { pid: 2 }, index: 1 }], key).map(key)).toEqual([1, 2, 3]);
  });

  test("puts several dropped rows back in order and clamps past the end", () => {
    const rows = [{ pid: 1 }];
    const leaving = [
      { row: { pid: 9 }, index: 7 },
      { row: { pid: 0 }, index: 0 },
    ];
    expect(withLeaving(rows, leaving, key).map(key)).toEqual([0, 1, 9]);
  });
});
