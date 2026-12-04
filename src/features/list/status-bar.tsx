import { ShortcutKeys } from "@/components/shortcut-keys";

/** The bottom bar: what the keyboard can do now, and the keys for the main action and Help. */
export function StatusBar({ selected, action }: { selected: number; action: "Quit" | "Kill" }) {
  return (
    <footer className="flex h-8.5 shrink-0 items-center gap-4 border-t px-4 text-caption text-fg-muted">
      <span className="min-w-0 flex-1 truncate">
        {selected > 0 ? `${selected} selected` : "↑ ↓ to move · Space to select"}
      </span>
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
