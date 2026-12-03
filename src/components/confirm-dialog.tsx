import { useRef, useState } from "react";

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

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  /** Red for actions that end something at once, orange for Elevation. */
  tone: "danger" | "warning";
  onConfirm: () => void;
}

const TONE = {
  danger: "bg-danger text-white hover:bg-danger/90",
  warning: "bg-warning text-white hover:bg-warning/90",
} as const;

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

  const confirm = () => {
    onClose();
    shown?.onConfirm();
  };

  return (
    <AlertDialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {/* Focus starts on the safe Cancel; Return still confirms, as in a macOS alert. */}
      <AlertDialogContent
        size="sm"
        initialFocus={cancelRef}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.repeat || event.nativeEvent.isComposing) return;
          event.preventDefault();
          confirm();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="text-title">{shown?.title}</AlertDialogTitle>
          <AlertDialogDescription className="text-body">
            {shown?.description}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} size="sm">
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction size="sm" className={TONE[shown?.tone ?? "danger"]} onClick={confirm}>
            {shown?.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
