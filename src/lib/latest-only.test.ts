import { describe, expect, test } from "vite-plus/test";

import { latestOnly } from "./latest-only";

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("latestOnly", () => {
  test("drops an older load that resolves after a newer one", async () => {
    const track = latestOnly();
    const shown: string[] = [];
    const older = deferred<string>();
    const newer = deferred<string>();
    const first = track(
      older.promise,
      (value) => shown.push(value),
      () => {},
    );
    const second = track(
      newer.promise,
      (value) => shown.push(value),
      () => {},
    );
    newer.resolve("after kill");
    older.resolve("before kill");
    await Promise.all([first, second]);
    expect(shown).toEqual(["after kill"]);
  });

  test("drops an older failure once a newer load started", async () => {
    const track = latestOnly();
    const errors: unknown[] = [];
    const older = deferred<string>();
    const first = track(
      older.promise,
      () => {},
      (reason) => errors.push(reason),
    );
    const second = track(
      Promise.resolve("ok"),
      () => {},
      (reason) => errors.push(reason),
    );
    older.reject("gone");
    await Promise.all([first, second]);
    expect(errors).toEqual([]);
  });

  test("still settles a dropped load, so a caller waiting on it goes on", async () => {
    const track = latestOnly();
    const older = deferred<number>();
    const first = track(
      older.promise,
      () => {},
      () => {},
    );
    void track(
      Promise.resolve(2),
      () => {},
      () => {},
    );
    older.resolve(1);
    await expect(first).resolves.toBeUndefined();
  });

  test("passes the newest failure on", async () => {
    const track = latestOnly();
    const errors: unknown[] = [];
    await track(
      Promise.reject(new Error("denied")),
      () => {},
      (reason) => errors.push(reason),
    );
    expect(errors).toHaveLength(1);
  });
});
