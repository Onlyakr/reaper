import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { shortcutKeys } from "@/lib/shortcut-symbols";
import { cn } from "@/lib/utils";

/**
 * Inside a sentence the keycaps are sized from the text around them (1.25em tall, centred on the
 * line), so they fit in the line box and a wrapped line does not crowd the next one.
 */
const INLINE_GROUP = "h-[1.25em] align-middle";
const INLINE_KEY = "h-full min-w-[1.5em] px-[0.35em] text-[length:max(12px,0.8em)] leading-none";

/** Prints a shortcut as Kbd chips, the macOS way. The only place a shortcut is drawn. */
export function ShortcutKeys({
  keys,
  inline = false,
  className,
}: {
  /** "mod+shift+k", an accelerator such as "alt+super+KeyK", or symbols such as ["⌘", "⌫"]. */
  keys: string | readonly string[];
  /** In a run of text: keycaps sized from the text, not the 20 px chip. */
  inline?: boolean;
  className?: string;
}) {
  const parsed = shortcutKeys(keys);
  return (
    <KbdGroup
      role="img"
      aria-label={parsed.map((key) => key.name).join(" ")}
      className={cn("align-middle", inline && INLINE_GROUP, className)}
    >
      {parsed.map((key, index) => (
        <Kbd key={index} aria-hidden className={inline ? INLINE_KEY : undefined}>
          {key.symbol}
        </Kbd>
      ))}
    </KbdGroup>
  );
}
