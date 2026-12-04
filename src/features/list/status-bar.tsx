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

/** The bottom bar: what the keyboard can do now, and the keys for the main action and Help. */
export function StatusBar({ selected, action }: { selected: number; action: "Quit" | "Kill" }) {
  const demo = useDemoMode();
  return (
    <footer className="flex h-8.5 shrink-0 items-center gap-4 border-t px-4 text-caption text-fg-muted">
      <span className="min-w-0 flex-1 truncate">
        {selected > 0 ? `${selected} selected` : "↑ ↓ to move · Space to select"}
      </span>
      {demo && (
        <span title="Sample data for screenshots. Nothing on this Mac is ended.">
          <StatusChip tone="neutral">Demo</StatusChip>
        </span>
      )}
      <span className="flex shrink-0 items-center gap-1.5">
        {action}
        <ShortcutKeys keys="mod+backspace" />
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        Help
        <ShortcutKeys keys={["?"]} />
      </span>
    </footer>
  );
}
