import { ACCESS_WORD } from "@/features/kill/access-word";
import { copyPid, copyToClipboard } from "@/features/list/copy";
import type { Access, ListeningPort, ProcessInfo, RunningApp } from "@/lib/commands";

import type { PaletteGroupKey } from "./rank";

/** A command that is not about a Target: Settings, Help, Refresh, a setting to flip. */
export interface PaletteCommand {
  id: string;
  name: string;
  keys?: string | readonly string[];
  run: () => void;
}

/** One result. `name`, `port` and `pid` are what `searchPalette` matches on. */
export type PaletteItem =
  | { kind: "app"; id: string; name: string; pid: number; app: RunningApp }
  | { kind: "port"; id: string; name: string; pid: number; port: number; row: ListeningPort }
  | { kind: "process"; id: string; name: string; pid: number; row: ProcessInfo }
  | { kind: "command"; id: string; name: string; command: PaletteCommand };

export const GROUP_HEADING: Record<PaletteGroupKey, string> = {
  apps: "Apps",
  ports: "Listening Ports",
  processes: "Processes",
  commands: "Commands",
};

export const appItem = (app: RunningApp): PaletteItem => ({
  kind: "app",
  id: `app-${app.pid}`,
  name: app.name,
  pid: app.pid,
  app,
});

export const portItem = (row: ListeningPort): PaletteItem => ({
  kind: "port",
  id: `port-${row.pid}-${row.address}-${row.port}`,
  name: row.processName,
  pid: row.pid,
  port: row.port,
  row,
});

export const processItem = (row: ProcessInfo): PaletteItem => ({
  kind: "process",
  id: `process-${row.pid}`,
  name: row.name,
  pid: row.pid,
  row,
});

export const commandItem = (command: PaletteCommand): PaletteItem => ({
  kind: "command",
  id: `command-${command.id}`,
  name: command.name,
  command,
});

/** What a result can do. The first one is what Return runs. */
export interface PaletteAction {
  label: string;
  /** What a risky action does, said before it runs (it also confirms). */
  risk?: string;
  run: () => void;
}

/** The Quit and Kill paths, as the rows run them: Force Quit and Kill confirm first. */
export interface PaletteEnders {
  quit: (app: RunningApp) => void;
  forceQuit: (app: RunningApp) => void;
  kill: (row: { pid: number; name: string; user: string | null; access: Access }) => void;
}

export const FORCE_QUIT_RISK = "Closes it at once. Unsaved work is lost.";

export function killLabel(access: Access): string | null {
  if (access === "protected") return null;
  return access === "foreign" ? "Kill as admin…" : "Kill";
}

/** The result's actions, main action first. A Protected Process can only be copied. */
export function actionsFor(item: PaletteItem, enders: PaletteEnders): PaletteAction[] {
  switch (item.kind) {
    case "app":
      return [
        { label: "Quit", run: () => enders.quit(item.app) },
        {
          label: "Force Quit…",
          risk: FORCE_QUIT_RISK,
          run: () => enders.forceQuit(item.app),
        },
        copyAction(item.pid),
      ];
    case "port":
    case "process": {
      const label = killLabel(item.row.access);
      const name = item.kind === "port" ? item.row.processName : item.row.name;
      const actions: PaletteAction[] = [];
      if (label !== null) {
        actions.push({ label, run: () => enders.kill({ ...item.row, name }) });
      }
      actions.push(copyAction(item.pid));
      if (item.kind === "port") {
        const port = item.port;
        actions.push({
          label: "Copy port",
          run: () => copyToClipboard(String(port), `port ${port}`),
        });
      }
      return actions;
    }
    case "command":
      return [{ label: "Run", run: item.command.run }];
  }
}

function copyAction(pid: number): PaletteAction {
  const { label, onSelect } = copyPid(pid);
  return { label, run: onSelect };
}

/** A Protected Process has no main action: Return lists what it can do instead. */
export function hasMainAction(item: PaletteItem): boolean {
  return item.kind === "app" || item.kind === "command" || killLabel(item.row.access) !== null;
}

/** The word a result's main action shows, or the status word when it has none. */
export function mainLabel(item: PaletteItem): string {
  switch (item.kind) {
    case "app":
      return "Quit";
    case "port":
    case "process":
      return killLabel(item.row.access) ?? ACCESS_WORD.protected;
    case "command":
      return "Run";
  }
}

/** What VoiceOver reads for a result, in the order the eye reads it. */
export function itemLabel(item: PaletteItem): string {
  switch (item.kind) {
    case "app":
      return `${item.name}, App, PID ${item.pid}`;
    case "port":
      return `${item.name} on port ${item.port}, ${ACCESS_WORD[item.row.access]}, PID ${item.pid}`;
    case "process":
      return `${item.name}, ${ACCESS_WORD[item.row.access]}, PID ${item.pid}`;
    case "command":
      return item.name;
  }
}
