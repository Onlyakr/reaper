/** A row on its way out, kept at the index it had when its Target ended. */
export interface LeavingRow<T> {
  row: T;
  index: number;
}

/**
 * Puts leaving rows back where they were, so a refresh that already dropped them cannot cut
 * their exit short. Rows still in `rows` are not doubled.
 */
export function withLeaving<T>(
  rows: readonly T[],
  leaving: readonly LeavingRow<T>[],
  keyOf: (row: T) => string | number,
): T[] {
  const present = new Set(rows.map(keyOf));
  const result = [...rows];
  const missing = leaving
    .filter(({ row }) => !present.has(keyOf(row)))
    .sort((a, b) => a.index - b.index);
  for (const { row, index } of missing) result.splice(Math.min(index, result.length), 0, row);
  return result;
}
