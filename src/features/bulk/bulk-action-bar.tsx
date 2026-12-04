import { useLayoutEffect, useRef, type ReactNode } from "react";

import { ClearIcon, Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { activeRowElement } from "@/features/keyboard/use-row-cursor";

/** The bar under the list while rows are selected. Actions come from the tab. */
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
  const focusInside = useRef(false);
  // Clear or a bulk run hides the bar; focus that was on it goes back to the list.
  useLayoutEffect(() => {
    if (shown || !focusInside.current) return;
    focusInside.current = false;
    const focused = document.activeElement;
    if (focused === null || focused === document.body) activeRowElement()?.focus();
  }, [shown]);
  if (!shown) return null;
  return (
    <section
      onFocus={() => {
        focusInside.current = true;
      }}
      onBlur={(event) => {
        if (event.relatedTarget !== null) focusInside.current = false;
      }}
      aria-label="Selected rows"
      className="mx-4 my-2 flex shrink-0 flex-wrap items-center justify-end gap-1.5 rounded-panel border bg-raised px-3 py-1.5"
    >
      <span className="min-w-0 flex-1 truncate text-body text-fg-muted">{count} selected</span>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={busy}
        onClick={onClear}
        aria-label="Clear selection"
        title="Clear selection"
      >
        <Icon icon={ClearIcon} strokeWidth={1.8} />
      </Button>
      {children}
    </section>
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
  return <Checkbox checked={checked} onCheckedChange={onToggle} aria-label={`Select ${name}`} />;
}
