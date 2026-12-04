import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { shortcutKeys } from "@/lib/shortcut-symbols";
import { cn } from "@/lib/utils";

/** Prints a shortcut as Kbd chips, the macOS way. The only place a shortcut is drawn. */
export function ShortcutKeys({
  keys,
  className,
}: {
  /** "mod+shift+k", an accelerator such as "alt+super+KeyK", or symbols such as ["⌘", "⌫"]. */
  keys: string | readonly string[];
  className?: string;
}) {
  const parsed = shortcutKeys(keys);
  return (
    <KbdGroup
      role="img"
      aria-label={parsed.map((key) => key.name).join(" ")}
      className={cn("align-middle", className)}
    >
      {parsed.map((key, index) => (
        <Kbd key={index} aria-hidden>
          {key.symbol}
        </Kbd>
      ))}
    </KbdGroup>
  );
}
