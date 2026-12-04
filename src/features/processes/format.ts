const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/** Bytes in binary units, as Activity Monitor shows them: 812 KB, 1.4 GB. */
export function memoryParts(bytes: number): { value: number; decimals: number; unit: string } {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return { value, decimals: unit > 0 && value < 10 ? 1 : 0, unit: UNITS[unit] };
}
