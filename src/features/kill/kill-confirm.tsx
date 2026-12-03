import { Icon, ShieldWarningIcon } from "@/components/icons";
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
import { Button } from "@/components/ui/button";

/** A Kill the user asked for, waiting for confirmation. `elevate` means Kill as admin. */
export interface KillRequest {
  pid: number;
  name: string;
  user: string | null;
  elevate: boolean;
}

/** The row action for an Own or Foreign Process. Shown on row hover and focus. */
export function KillButton({
  name,
  pid,
  elevate,
  killing,
  onKill,
}: {
  name: string;
  pid: number;
  elevate: boolean;
  killing: boolean;
  onKill: () => void;
}) {
  const tone = elevate
    ? "text-warning hover:bg-warning/10 hover:text-warning"
    : "text-danger hover:bg-danger/10 hover:text-danger";
  const button = (
    <Button
      variant="ghost"
      size="xs"
      disabled={killing}
      onClick={onKill}
      aria-label={`${elevate ? "Kill as admin" : "Kill"} ${name} (PID ${pid})`}
      className={`shrink-0 rounded-control text-caption ${tone} focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 ${killing ? "opacity-100" : "opacity-0"}`}
    >
      {killing ? "Killing…" : elevate ? "Kill as admin…" : "Kill"}
    </Button>
  );
  if (!elevate) return button;
  // The shield stays visible so a Foreign row reads as one before hover.
  return (
    <span className="flex shrink-0 items-center gap-1 text-warning">
      {button}
      <Icon icon={ShieldWarningIcon} size={14} strokeWidth={1.8} aria-label="Foreign Process" />
    </span>
  );
}

/** Says what will happen before the Kill, and for Elevation, why macOS will ask for a password. */
export function ConfirmKill({
  request,
  onCancel,
  onConfirm,
}: {
  request: KillRequest | null;
  onCancel: () => void;
  onConfirm: (request: KillRequest) => void;
}) {
  const target = request ? `${request.name} (PID ${request.pid})` : "";
  return (
    <AlertDialog
      open={request !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-title">
            {request?.elevate ? `Kill ${target} as admin?` : `Kill ${target}?`}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-body">
            {request?.elevate
              ? `${target} belongs to ${request.user ?? "another user"}. macOS will ask for an administrator password. Reaper never sees it. Then it gets SIGTERM, and SIGKILL after 3 seconds.`
              : "It gets SIGTERM, then SIGKILL after 3 seconds."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Cancel</AlertDialogCancel>
          <AlertDialogAction
            size="sm"
            className={
              request?.elevate
                ? "bg-warning text-white hover:bg-warning/90"
                : "bg-danger text-white hover:bg-danger/90"
            }
            onClick={() => {
              if (request) onConfirm(request);
            }}
          >
            {request?.elevate ? "Kill as admin…" : "Kill"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
