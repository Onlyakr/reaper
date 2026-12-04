import type { Ref } from "react";

import { ShortcutKeys } from "@/components/shortcut-keys";
import { Icon, SearchIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";

/** The tab's search, with its ⌘F chip. */
export function SearchField({
  ref,
  value,
  onChange,
  placeholder,
  label,
}: {
  ref: Ref<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <Icon
        icon={SearchIcon}
        size={16}
        strokeWidth={1.8}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-subtle"
      />
      <Input
        ref={ref}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        aria-keyshortcuts="Meta+F"
        spellCheck={false}
        autoComplete="off"
        className="pr-12 pl-8"
      />
      {/* Hidden while typing: WebKit draws its clear button in the same spot. */}
      {value === "" && (
        <span aria-hidden className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2">
          <ShortcutKeys keys="mod+f" />
        </span>
      )}
    </div>
  );
}
