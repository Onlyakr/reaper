import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, type ReactNode, type Ref } from "react";

import { ClearIcon, Icon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { activeRowElement } from "@/features/keyboard/use-row-cursor";
import { ACTION_BAR_MS, ACTION_BAR_RISE_PX } from "@/lib/motion";

const HIDDEN = { opacity: 0, y: ACTION_BAR_RISE_PX };
const SHOWN = { opacity: 1, y: 0 };

/**
 * The bar under the list while rows are selected. Actions come from the tab. It slides up 8 px and
 * fades in, and reverses on its way out (DESIGN.md Motion); while leaving it shows what it last
 * showed and takes no clicks or focus. It sits under the list, never over it.
 */
export function BulkActionBar({
  count,
  busy,
  onClear,
  children,
}: {
  count: number;
  busy: boolean;
  onClear: () => void;
  children: ReactNode;
}) {
  const shown = count > 0 || busy;
  const bar = useRef<HTMLElement>(null);
  const focusInside = useRef(false);
  // Clear or a bulk run hides the bar; focus that was on it goes back to the list. The bar stays in
  // the page while it slides out, so focus still on it counts as lost too.
  useLayoutEffect(() => {
    if (shown || !focusInside.current) return;
    focusInside.current = false;
    const focused = document.activeElement;
    if (focused === null || focused === document.body || bar.current?.contains(focused)) {
      activeRowElement()?.focus();
    }
  }, [shown]);
  return (
    <AnimatePresence initial={false}>
      {shown && (
        <Bar
          key="bar"
          ref={bar}
          count={count}
          busy={busy}
          onClear={onClear}
          onFocusIn={() => {
            focusInside.current = true;
          }}
          onFocusOut={() => {
            focusInside.current = false;
          }}
        >
          {children}
        </Bar>
      )}
    </AnimatePresence>
  );
}

/** The bar itself. While it slides out it keeps what it last showed, inert. */
function Bar({
  ref,
  count,
  busy,
  onClear,
  onFocusIn,
  onFocusOut,
  children,
}: {
  ref: Ref<HTMLElement>;
  count: number;
  busy: boolean;
  onClear: () => void;
  onFocusIn: () => void;
  onFocusOut: () => void;
  children: ReactNode;
}) {
  const present = useIsPresent();
  const reduce = useReducedMotion();
  return (
    <motion.section
      ref={ref}
      inert={!present}
      initial={HIDDEN}
      animate={SHOWN}
      exit={HIDDEN}
      transition={{ duration: reduce ? 0 : ACTION_BAR_MS / 1000, ease: "easeOut" }}
      onFocus={onFocusIn}
      onBlur={(event) => {
        if (event.relatedTarget !== null) onFocusOut();
      }}
      aria-label="Selected rows"
      className="mx-4 mt-2 flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-panel bg-raised px-3 py-2"
    >
      <span className="min-w-0 flex-1 truncate text-body text-fg-muted">{count} selected</span>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost"
              disabled={busy}
              onClick={onClear}
              aria-label="Clear selection"
              aria-keyshortcuts="Escape"
            />
          }
        >
          <Icon icon={ClearIcon} strokeWidth={1.8} />
        </TooltipTrigger>
        <TooltipContent>
          Clear selection
          <ShortcutKeys keys="escape" />
        </TooltipContent>
      </Tooltip>
      {children}
    </motion.section>
  );
}

/** A row's checkbox. Rows that cannot be ended in bulk keep the space so names stay aligned. */
export function RowCheckbox({
  name,
  checked,
  selectable,
  onToggle,
}: {
  name: string;
  checked: boolean;
  selectable: boolean;
  onToggle: () => void;
}) {
  if (!selectable) return <span aria-hidden className="size-4 shrink-0" />;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Checkbox
            checked={checked}
            onCheckedChange={onToggle}
            aria-label={`Select ${name}`}
            aria-keyshortcuts="Space"
          />
        }
      />
      <TooltipContent>
        {checked ? "Deselect" : "Select"}
        <ShortcutKeys keys="space" />
      </TooltipContent>
    </Tooltip>
  );
}
