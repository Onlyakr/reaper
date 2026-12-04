import { useMemo } from "react";

import { ConfirmDialog, type ConfirmRequest } from "@/components/confirm-dialog";
import { sigkillAfter, useGracePeriod } from "@/features/settings/use-grace-period";

/** A Kill the user asked for, waiting for confirmation. `elevate` means Kill as admin. */
export interface KillRequest {
  pid: number;
  name: string;
  user: string | null;
  elevate: boolean;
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
  const graceSecs = useGracePeriod();
  const confirm = useMemo<ConfirmRequest | null>(() => {
    if (request === null) return null;
    const target = `${request.name} (PID ${request.pid})`;
    return request.elevate
      ? {
          title: `Kill ${target} as admin?`,
          description: `${target} belongs to ${request.user ?? "another user"}. macOS will ask for an administrator password. Reaper never sees it. Then it gets SIGTERM, and ${sigkillAfter(graceSecs)}.`,
          confirmLabel: "Kill as admin…",
          tone: "warning",
          onConfirm: () => onConfirm(request),
        }
      : {
          title: `Kill ${target}?`,
          description: `It gets SIGTERM, then ${sigkillAfter(graceSecs)}.`,
          confirmLabel: "Kill",
          tone: "danger",
          onConfirm: () => onConfirm(request),
        };
  }, [request, onConfirm, graceSecs]);
  return <ConfirmDialog request={confirm} onClose={onCancel} />;
}
