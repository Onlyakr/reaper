import { useEffect, useState } from "react";

import { ShortcutKeys } from "@/components/shortcut-keys";
import { StatusChip } from "@/features/list/status-chip";
import { isDemoMode } from "@/lib/commands";

// Fixed for the life of the app, so every tab shares one answer.
let demoMode: Promise<boolean> | null = null;

function useDemoMode(): boolean {
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    let live = true;
    demoMode ??= isDemoMode().catch(() => false);
    void demoMode.then((on) => {
      if (live) setDemo(on);
    });
    return () => {
      live = false;
    };
  }, []);
  return demo;
}

/**
 * The bottom bar: what the keyboard can do now. Search, the row's actions and Commands (always),
 * and how to move and select when there is room; Help has its own button in the header. The same on every tab, so switching tabs moves nothing, and it
 * never repeats the selected count (the action bar says it).
 */
export function StatusBar() {
  const demo = useDemoMode();
  return (
    <footer className="flex h-9 shrink-0 items-center gap-4 px-4 text-caption text-fg-muted">
      {/*
        Whole or not at all: after the empty, line-tall first item, the hint wraps onto a clipped
        second line when the key chips leave too little room for it.
      */}
      <span className="flex h-lh min-w-0 flex-1 flex-wrap overflow-hidden">
        <span aria-hidden className="h-lh" />
        <span className="whitespace-nowrap">↑ ↓ to move · Space to select</span>
      </span>
      {demo && <StatusChip word="Demo" />}
      <Hint label="Search" keys={["/"]} />
      <Hint label="Actions" keys="enter" />
      <Hint label="Commands" keys="mod+k" />
    </footer>
  );
}

function Hint({ label, keys }: { label: string; keys: string | readonly string[] }) {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      {label}
      <ShortcutKeys keys={keys} />
    </span>
  );
}
