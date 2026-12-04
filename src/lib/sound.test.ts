import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import dusk from "@/components/sounds/dusk";
import nudge from "@/components/sounds/nudge";

import type { EndOutcome } from "./commands";

const engine = vi.hoisted(() => ({
  playSound: vi.fn(() => Promise.resolve()),
  setSoundVolume: vi.fn(),
  unlockSound: vi.fn(),
}));

vi.mock("@/components/sounds/react-bits-sound", () => engine);

const { SOUND_VOLUME, bulkSound, outcomeSound, playBulkSound, playSound, syncSoundEffects } =
  await import("./sound");

const ended: EndOutcome = { kind: "ended" };
const sigkill: EndOutcome = { kind: "endedAfterSigkill" };
const refused: EndOutcome = { kind: "refused", reason: "Protected Process" };
const failed: EndOutcome = { kind: "failed", reason: "permission denied" };
const cancelled: EndOutcome = { kind: "cancelled" };

beforeEach(() => {
  vi.clearAllMocks();
  syncSoundEffects(false);
});

afterEach(() => vi.unstubAllGlobals());

describe("playSound", () => {
  test("is silent while Sound effects is off", () => {
    playSound("dusk");
    expect(engine.playSound).not.toHaveBeenCalled();
  });

  test("plays the named recipe at a quiet volume once turned on", () => {
    syncSoundEffects(true);
    playSound("nudge");
    expect(engine.setSoundVolume).toHaveBeenCalledWith(SOUND_VOLUME);
    expect(SOUND_VOLUME).toBeLessThan(0.5);
    expect(engine.playSound).toHaveBeenCalledWith(nudge);
  });

  test("is silent while the window is hidden", () => {
    vi.stubGlobal("document", { visibilityState: "hidden" });
    syncSoundEffects(true);
    playSound("dusk");
    expect(engine.playSound).not.toHaveBeenCalled();
  });

  test("stops again when turned off", () => {
    syncSoundEffects(true);
    syncSoundEffects(false);
    playSound("check");
    expect(engine.playSound).not.toHaveBeenCalled();
  });

  test("creates the audio context on the first gesture after turning on, not before", () => {
    const listeners = new Map<string, () => void>();
    vi.stubGlobal("window", {
      addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
    });
    syncSoundEffects(true);
    expect(engine.unlockSound).not.toHaveBeenCalled();
    listeners.get("pointerdown")?.();
    expect(engine.unlockSound).toHaveBeenCalledTimes(1);
    expect(listeners.size).toBe(0);
  });
});

describe("outcomeSound", () => {
  test("Dusk when a Quit or Kill ended", () => {
    expect(outcomeSound(ended)).toBe("dusk");
    expect(outcomeSound(sigkill)).toBe("dusk");
  });

  test("Shrug when it failed or was refused", () => {
    expect(outcomeSound(failed)).toBe("shrug");
    expect(outcomeSound(refused)).toBe("shrug");
  });

  test("nothing when the user cancelled", () => {
    expect(outcomeSound(cancelled)).toBeNull();
  });
});

describe("bulkSound", () => {
  test("one Settle for a run where anything ended, instead of a Dusk each", () => {
    expect(bulkSound([ended, ended, failed])).toBe("settle");
  });

  test("Shrug when nothing ended", () => {
    expect(bulkSound([failed, refused])).toBe("shrug");
  });

  test("nothing for an empty run", () => {
    expect(bulkSound([])).toBeNull();
  });

  test("plays once per run", () => {
    syncSoundEffects(true);
    playBulkSound([ended, ended, ended]);
    expect(engine.playSound).toHaveBeenCalledTimes(1);
    expect(engine.playSound).not.toHaveBeenCalledWith(dusk);
  });
});
