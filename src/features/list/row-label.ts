/**
 * A row's spoken name: its facts in screen order, joined with commas so VoiceOver pauses where
 * the layout only leaves a gap. Missing facts are skipped.
 */
export function rowLabel(parts: readonly (string | false | null | undefined)[]): string {
  return parts.filter((part): part is string => typeof part === "string" && part !== "").join(", ");
}
