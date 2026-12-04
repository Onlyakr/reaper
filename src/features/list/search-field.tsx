import type { ReactNode, Ref } from "react";

import { ShortcutKeys } from "@/components/shortcut-keys";
import { ClearIcon, Icon, SearchIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** The tab's search, with its `/` chip (⌘F works too). */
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
        aria-keyshortcuts="/ Meta+F"
        spellCheck={false}
        autoComplete="off"
        // WebKit's own clear button is hidden; ours sits in the keycap's slot, 8 px from the edge.
        className="pr-8 pl-8 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value === "" ? (
        <span aria-hidden className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2">
          <ShortcutKeys keys={["/"]} />
        </span>
      ) : (
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label="Clear search"
                aria-keyshortcuts="Escape"
                // Keeps focus in the field, so typing goes on after a clear.
                onPointerDown={(event) => event.preventDefault()}
                onClick={(event) => {
                  onChange("");
                  event.currentTarget.parentElement?.querySelector("input")?.focus();
                }}
                className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-control text-fg-subtle outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
              />
            }
          >
            <Icon icon={ClearIcon} size={14} strokeWidth={2} aria-hidden />
          </TooltipTrigger>
          <TooltipContent>
            Clear search
            <ShortcutKeys keys="escape" />
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

/**
 * The row under the tab intro: the search field, then any tab controls (sort, Refresh) on the
 * same 30 px line, so every tab's list starts at the same height. A container: when it is narrow
 * (`narrow-search`), tab controls take a compact form so the field keeps room to type.
 */
export function SearchRow({ children }: { children: ReactNode }) {
  return (
    <div className="@container/search flex h-7.5 shrink-0 items-center gap-2 px-4 mb-4">
      {children}
    </div>
  );
}
