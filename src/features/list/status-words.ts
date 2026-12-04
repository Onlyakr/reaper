/** What a chip's dot shows. The colour is only on the dot; the word carries the status. */
export type StatusTone = "success" | "warning" | "neutral";

/**
 * Every status word a chip can show, its dot, what it means, and an optional short word for a row
 * with little room (the tooltip still says the whole word). The chip's tooltip and Help's
 * Status words both read from here, so the tooltip is never the only place the meaning lives.
 */
export const STATUS_WORDS = {
  "In front": { tone: "success", meaning: "The App you are using now." },
  Hidden: { tone: "neutral", meaning: "Its windows are hidden. It is still running." },
  Yours: { tone: "success", meaning: "You started it. Kill ends it right away." },
  "Needs admin password": {
    tone: "warning",
    short: "Admin",
    meaning: "Another user runs it. macOS will ask for your password; Reaper never sees it.",
  },
  Protected: { tone: "neutral", meaning: "macOS needs it, so Reaper never ends it." },
  Demo: { tone: "neutral", meaning: "Sample data for screenshots. Nothing on this Mac is ended." },
} as const satisfies Record<string, { tone: StatusTone; meaning: string; short?: string }>;

export type StatusWord = keyof typeof STATUS_WORDS;
