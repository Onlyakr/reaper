import { useSyncExternalStore } from "react";

import { currentAnnouncement, subscribeAnnouncements } from "@/lib/announce";

/** The one polite live region. Keyed by id, so a repeated message is read again. */
export function Announcer() {
  const { text, id } = useSyncExternalStore(subscribeAnnouncements, currentAnnouncement);
  return (
    <div role="status" aria-live="polite" aria-atomic className="sr-only">
      {text !== "" && <span key={id}>{text}</span>}
    </div>
  );
}
