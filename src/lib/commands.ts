import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

// End actions

/** Mirrors `EndOutcome` in src-tauri/src/outcome.rs. */
export type EndOutcome =
  | { kind: "ended" }
  | { kind: "endedAfterSigkill" }
  | { kind: "refused"; reason: string }
  | { kind: "cancelled" }
  | { kind: "failed"; reason: string };

// Apps

export interface RunningApp {
  pid: number;
  name: string;
  bundleId: string | null;
  /** PNG data URL. */
  icon: string | null;
  active: boolean;
  hidden: boolean;
}

export function listApps(): Promise<RunningApp[]> {
  return invoke<RunningApp[]>("list_apps");
}

export function onAppsChanged(handler: () => void): Promise<UnlistenFn> {
  return listen("apps-changed", handler);
}

// Ports

export interface ListeningPort {
  port: number;
  address: string;
  pid: number;
  processName: string;
  user: string | null;
  uid: number | null;
}

export function listListeningPorts(): Promise<ListeningPort[]> {
  return invoke<ListeningPort[]>("list_listening_ports");
}
