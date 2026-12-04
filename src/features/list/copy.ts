import { toast } from "sonner";

/** Copies `text` and says so: nothing on screen shows a copy happened. */
export function copyToClipboard(text: string, what: string) {
  navigator.clipboard.writeText(text).then(
    () => toast(`Copied ${what}`),
    (reason: unknown) => toast.error(`Could not copy ${what}: ${String(reason)}`),
  );
}

export const copyPid = (pid: number) => ({
  label: "Copy PID",
  onSelect: () => copyToClipboard(String(pid), `PID ${pid}`),
});
