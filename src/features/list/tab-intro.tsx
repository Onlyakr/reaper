import type { ReactNode } from "react";

/** The tab's name, a count, and one plain sentence on what the tab is for. */
export function TabIntro({
  title,
  count,
  children,
}: {
  title: string;
  count: string | null;
  children: ReactNode;
}) {
  return (
    <div className="shrink-0 px-4 pt-3 pb-2.5">
      <h2 className="text-title font-semibold">
        {title}
        {count !== null && <span className="text-body font-normal text-fg-muted"> · {count}</span>}
      </h2>
      <p className="mt-0.5 text-body text-fg-muted">{children}</p>
    </div>
  );
}
