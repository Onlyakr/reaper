import type { RunningApp } from "@/lib/commands";

export function filterApps(apps: readonly RunningApp[], query: string): RunningApp[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return [...apps];
  return apps.filter((app) => app.name.toLocaleLowerCase().includes(needle));
}
