import type { ListeningPort } from "@/lib/commands";

export function searchPorts(ports: readonly ListeningPort[], query: string): ListeningPort[] {
  const needle = query.trim().toLowerCase();
  return ports
    .filter(
      (port) =>
        needle === "" ||
        String(port.port).includes(needle) ||
        port.processName.toLowerCase().includes(needle),
    )
    .toSorted((a, b) => a.port - b.port || a.pid - b.pid);
}
