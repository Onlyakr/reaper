import type { ReactNode } from "react";

/** What the dot means. The colour is only on the dot; the word carries the status. */
export type StatusTone = "success" | "warning" | "neutral";

const DOT: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  neutral: "bg-fg-subtle",
};

/** A status as a word with a small dot: In front, Hidden, Yours, Needs admin password, Protected. */
export function StatusChip({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <span className="inline-flex h-4.5 shrink-0 items-center gap-1.5 rounded-full border bg-raised px-1.5 font-sans text-caption leading-none text-fg">
      <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${DOT[tone]}`} />
      {children}
    </span>
  );
}
