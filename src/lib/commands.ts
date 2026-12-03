import { invoke } from "@tauri-apps/api/core";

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
