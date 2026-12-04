import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { BulkActionBar } from "@/features/bulk/bulk-action-bar";
import { PROCESS, countOf } from "@/features/bulk/summarize-outcomes";

import type { BulkKill } from "./use-bulk-kill";

/** The action bar and confirm for a bulk Kill. */
export function BulkKillControls({ bulk }: { bulk: BulkKill }) {
  return (
    <>
      <BulkActionBar count={bulk.selected.size} busy={bulk.busy} onClear={bulk.clear}>
        <Button
          size="sm"
          variant="end"
          disabled={bulk.busy || bulk.targets.length === 0}
          onClick={bulk.killSelected}
        >
          {bulk.busy ? "Killing…" : `Kill ${countOf(bulk.targets.length, PROCESS)}`}
        </Button>
      </BulkActionBar>
      <ConfirmDialog request={bulk.confirm} onClose={bulk.closeConfirm} />
    </>
  );
}
