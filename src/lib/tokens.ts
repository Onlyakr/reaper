/** The colour tokens from DESIGN.md, as src/index.css writes them. tokens.test.ts keeps both in sync. */
export const TOKENS = {
  dark: {
    bg: "#111113",
    fg: "#f5f5f5",
    "fg-muted": "#a8a8a8",
    "fg-subtle": "#8a8a8a",
    danger: "#ff453a",
    warning: "#ff9f0a",
    success: "#30d158",
    ring: "#e5e5e5",
  },
  light: {
    bg: "#fafafa",
    fg: "#0f0f0f",
    "fg-muted": "#565656",
    "fg-subtle": "#6b6b6b",
    danger: "#ff3b30",
    warning: "#c76a00",
    success: "#1f9d45",
    ring: "#111113",
  },
} as const;

export type Theme = keyof typeof TOKENS;

/** The lightest and darkest stops of the `chrome-led` gradient, under its white label. */
export const LED_STOPS = ["#d8382f", "#8f1510"] as const;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of an opaque `#rrggbb` colour. */
export function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => channel(Number.parseInt(hex.slice(at, at + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two opaque `#rrggbb` colours, from 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
