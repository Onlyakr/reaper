/// <reference types="node" />
import { readFileSync } from "node:fs";

import { describe, expect, test } from "vite-plus/test";

import { LED_STOPS, TOKENS, contrast, type Theme } from "./tokens";

// Read from disk: Vitest stubs CSS imports, even with ?raw.
const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const THEMES: readonly Theme[] = ["dark", "light"];

/** The first `:root` block (dark) and the one under prefers-color-scheme: light. */
function themeBlock(theme: Theme): string {
  const start =
    theme === "dark" ? css.indexOf(":root {") : css.indexOf("@media (prefers-color-scheme: light)");
  return css.slice(start, css.indexOf("}", start));
}

describe("token contrast on bg", () => {
  for (const theme of THEMES) {
    const t = TOKENS[theme];
    test(`${theme}: fg and fg-muted reach 4.5:1`, () => {
      expect(contrast(t.fg, t.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t["fg-muted"], t.bg)).toBeGreaterThanOrEqual(4.5);
    });
    test(`${theme}: fg-subtle reaches 3:1`, () => {
      expect(contrast(t["fg-subtle"], t.bg)).toBeGreaterThanOrEqual(3);
    });
    test(`${theme}: the focus ring reaches 3:1`, () => {
      expect(contrast(t.ring, t.bg)).toBeGreaterThanOrEqual(3);
    });
  }

  test("the white label on chrome-led reaches 4.5:1 across the gradient", () => {
    for (const stop of LED_STOPS) expect(contrast("#ffffff", stop)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("tokens.ts mirrors index.css", () => {
  for (const theme of THEMES) {
    test(theme, () => {
      const block = themeBlock(theme);
      for (const [name, hex] of Object.entries(TOKENS[theme])) {
        expect(block, `--${name}`).toContain(`--${name}: ${hex};`);
      }
    });
  }
});

describe("no text under 12 px", () => {
  test("the caption size is 12 px", () => {
    expect(css).toContain("--text-caption: 12px;");
  });

  test("no source file sets a smaller text size", () => {
    const sources = import.meta.glob<string>("/src/**/*.{ts,tsx}", {
      query: "?raw",
      import: "default",
      eager: true,
    });
    expect(Object.keys(sources).length).toBeGreaterThan(20);
    const tooSmall: string[] = [];
    for (const [path, text] of Object.entries(sources)) {
      for (const match of text.matchAll(/text-\[(\d*\.?\d+)(px|rem|em)\]|\btext-(2xs|3xs)\b/g)) {
        const [, size, unit] = match;
        const px = size === undefined ? 0 : Number(size) * (unit === "px" ? 1 : 16);
        if (px < 12) tooSmall.push(`${path}: ${match[0]}`);
      }
    }
    expect(tooSmall).toEqual([]);
  });
});
