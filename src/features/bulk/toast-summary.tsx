import { toast } from "sonner";

import type { OutcomeSummary } from "./summarize-outcomes";

export function toastSummary({ tone, title, failures }: OutcomeSummary) {
  const description =
    failures.length === 0 ? undefined : (
      <ul className="flex flex-col gap-0.5">
        {failures.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    );
  if (tone === "success") toast.success(title);
  else if (tone === "error") toast.error(title, { description });
  else toast(title, { description });
}
