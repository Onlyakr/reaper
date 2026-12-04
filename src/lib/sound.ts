import check from "@/components/sounds/check";
import dusk from "@/components/sounds/dusk";
import nudge from "@/components/sounds/nudge";
import popover from "@/components/sounds/popover";
import {
  playSound as playRecipe,
  setSoundVolume,
  unlockSound,
  type Recipe,
} from "@/components/sounds/react-bits-sound";
import settle from "@/components/sounds/settle";
import shrug from "@/components/sounds/shrug";

import type { EndOutcome } from "./commands";

/** DESIGN.md Sound: one name per moment that matters. */
const RECIPES = { dusk, shrug, popover, check, settle, nudge } satisfies Record<string, Recipe>;

export type SoundName = keyof typeof RECIPES;

/** Quiet by default: UI sounds sit under whatever else is playing. */
export const SOUND_VOLUME = 0.35;

let enabled = false;
let unlockArmed = false;

const GESTURES = ["pointerdown", "keydown"] as const;

/**
 * WebKit starts an AudioContext suspended unless a user gesture resumes it, and an outcome
 * sound plays after an async command, outside the gesture. So the context is created on the
 * first gesture after sounds are turned on, never before.
 */
function armUnlock() {
  if (unlockArmed || typeof window === "undefined") return;
  unlockArmed = true;
  const unlock = () => {
    for (const type of GESTURES) window.removeEventListener(type, unlock, true);
    unlockArmed = false;
    if (enabled) unlockSound();
  };
  for (const type of GESTURES) window.addEventListener(type, unlock, true);
}

/** Mirrors the "Sound effects" setting. Off until the setting says otherwise. */
export function syncSoundEffects(on: boolean) {
  enabled = on;
  if (on) {
    setSoundVolume(SOUND_VOLUME);
    armUnlock();
  }
}

const windowHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

/** Plays one UI sound. Does nothing while Sound effects is off or the window is hidden. */
export function playSound(name: SoundName) {
  if (!enabled || windowHidden()) return;
  void playRecipe(RECIPES[name]).catch(() => undefined);
}

/** The sound for one Quit or Kill: Dusk when it ended, Shrug when it failed or was refused. */
export function outcomeSound(outcome: EndOutcome): SoundName | null {
  switch (outcome.kind) {
    case "ended":
    case "endedAfterSigkill":
      return "dusk";
    case "refused":
    case "failed":
      return "shrug";
    case "cancelled":
      return null;
  }
}

/** One sound for a whole bulk run: Settle when anything ended, Shrug when nothing did. */
export function bulkSound(outcomes: readonly EndOutcome[]): SoundName | null {
  const sounds = outcomes.map(outcomeSound);
  if (sounds.includes("dusk")) return "settle";
  if (sounds.includes("shrug")) return "shrug";
  return null;
}

export function playOutcomeSound(outcome: EndOutcome) {
  const name = outcomeSound(outcome);
  if (name) playSound(name);
}

export function playBulkSound(outcomes: readonly EndOutcome[]) {
  const name = bulkSound(outcomes);
  if (name) playSound(name);
}
