import type { ReactNode } from "react";

/** The tab's name, a count, and one plain sentence on what the tab is for. */
export function TabIntro({
  title,
  count,
  children,
}: {
  title: string;
  count: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="shrink-0 px-4 pt-2 pb-4">
      <h2 className="text-heading font-semibold">
        {title}
        {count !== null && <span className="text-body font-normal text-fg-muted"> · {count}</span>}
      </h2>
      <p className="mt-1 text-body text-pretty text-fg-muted">{children}</p>
    </div>
  );
}
