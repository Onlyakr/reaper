/** What the palette searches on: a name, and the port and PID when there are any. */
export interface Searchable {
  name: string;
  port?: number;
  pid?: number;
}

/** Lower is better. Anything that does not match has no rank. */
export const MATCH = {
  exactPort: 0,
  exactPid: 1,
  namePrefix: 2,
  nameContains: 3,
  numberContains: 4,
} as const;

export function matchRank(query: string, item: Searchable): number | null {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === "") return MATCH.exactPort;
  const port = item.port === undefined ? null : String(item.port);
  const pid = item.pid === undefined ? null : String(item.pid);
  const name = item.name.toLocaleLowerCase();
  if (port === needle) return MATCH.exactPort;
  if (pid === needle) return MATCH.exactPid;
  if (name.startsWith(needle)) return MATCH.namePrefix;
  if (name.includes(needle)) return MATCH.nameContains;
  if (port?.includes(needle) || pid?.includes(needle)) return MATCH.numberContains;
  return null;
}

export type PaletteGroupKey = "apps" | "ports" | "processes" | "commands";

export interface PaletteGroup<T extends Searchable> {
  key: PaletteGroupKey;
  items: readonly T[];
}

/** How many results each group shows, so one group cannot push the others out of view. */
export const GROUP_LIMIT: Record<PaletteGroupKey, number> = {
  apps: 6,
  ports: 6,
  processes: 6,
  commands: 10,
};

/**
 * The palette's results. Inside a group: best match first (exact port, exact PID, name prefix,
 * name contains, then a port or PID that contains the query), ties in the order given. Groups keep
 * the order given (Apps, Listening Ports, Processes, Commands) unless another group has a better
 * best match, so `3000` puts the Process on port 3000 first. With no query, Processes are left out:
 * there are hundreds.
 */
export function searchPalette<T extends Searchable>(
  query: string,
  groups: readonly PaletteGroup<T>[],
): PaletteGroup<T>[] {
  const empty = query.trim() === "";
  return groups
    .map((group, order) => {
      const ranked =
        empty && group.key === "processes"
          ? []
          : group.items
              .map((item, index) => ({ item, index, rank: matchRank(query, item) }))
              .filter((entry): entry is typeof entry & { rank: number } => entry.rank !== null)
              .toSorted((a, b) => a.rank - b.rank || a.index - b.index)
              .slice(0, GROUP_LIMIT[group.key]);
      return { key: group.key, order, ranked };
    })
    .filter((group) => group.ranked.length > 0)
    .toSorted((a, b) => a.ranked[0].rank - b.ranked[0].rank || a.order - b.order)
    .map((group) => ({ key: group.key, items: group.ranked.map((entry) => entry.item) }));
}
