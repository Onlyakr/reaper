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
 * The bottom bar: what the keyboard can do now. Search, the main action and Commands; Help has
 * its own button in the header.
 */
export function StatusBar({ selected, action }: { selected: number; action: "Quit" | "Kill" }) {
  const demo = useDemoMode();
  return (
    <footer className="flex h-9 shrink-0 items-center gap-4 px-4 text-caption text-fg-muted">
      <span className="min-w-0 flex-1 truncate">
        {selected > 0 ? `${selected} selected` : "↑ ↓ to move · Space to select"}
      </span>
      {demo && <StatusChip word="Demo" />}
      <Hint label="Search" keys={["/"]} />
      <Hint label={action} keys="enter" />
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
