import { useEffect, useRef, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { playSound } from "@/lib/sound";

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  /** Red for actions that end something at once, orange for Elevation. */
  tone: "danger" | "warning";
  onConfirm: () => void;
}

const TONE = { danger: "end", warning: "warning" } as const;

/** A confirm for a destructive action. Open while `request` is set. */
export function ConfirmDialog({
  request,
  onClose,
}: {
  request: ConfirmRequest | null;
  onClose: () => void;
}) {
  // Keep the last request so the dialog keeps its text while it fades out.
  const [shown, setShown] = useState(request);
  if (request !== null && request !== shown) setShown(request);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const open = request !== null;

  useEffect(() => {
    if (open) playSound("popover");
  }, [open]);

  const confirm = () => {
    onClose();
    shown?.onConfirm();
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {/* Focus starts on the safe Cancel, so Return cancels; Tab reaches the destructive action (Apple HIG for destructive alerts). */}
      <AlertDialogContent size="sm" initialFocus={cancelRef}>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-title">{shown?.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-body">
            {shown?.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant={TONE[shown?.tone ?? "danger"]} onClick={confirm}>
            {shown?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
