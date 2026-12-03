import type { ProcessInfo } from "@/lib/commands";

/** Keeps the Processes whose name or PID contains the query, in the order given. */
export function searchProcesses(processes: readonly ProcessInfo[], query: string): ProcessInfo[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [...processes];
  return processes.filter(
    (process) =>
      String(process.pid).includes(needle) || process.name.toLowerCase().includes(needle),
  );
}
