import { describe, expect, it } from "vite-plus/test";

import { createAnnouncer } from "./announce";

describe("createAnnouncer", () => {
  it("starts silent", () => {
    expect(createAnnouncer().current().text).toBe("");
  });

  it("tells listeners each message, with a new id even for the same words", () => {
    const announcer = createAnnouncer();
    const heard: { text: string; id: number }[] = [];
    announcer.subscribe((announcement) => heard.push(announcement));
    announcer.announce("node: Killing…");
    announcer.announce("node: Killing…");
    expect(heard.map((announcement) => announcement.text)).toEqual([
      "node: Killing…",
      "node: Killing…",
    ]);
    expect(heard[0].id).not.toBe(heard[1].id);
    expect(announcer.current()).toBe(heard[1]);
  });

  it("stops telling a listener once it unsubscribes", () => {
    const announcer = createAnnouncer();
    const heard: string[] = [];
    const stop = announcer.subscribe((announcement) => heard.push(announcement.text));
    stop();
    announcer.announce("Discord: Ended");
    expect(heard).toEqual([]);
  });
});
