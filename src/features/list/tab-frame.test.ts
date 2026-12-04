import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vite-plus/test";

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");

const TABS = {
  apps: read("../apps/apps-tab.tsx"),
  ports: read("../ports/ports-tab.tsx"),
  processes: read("../processes/processes-tab.tsx"),
};

/** The frame every tab shares, top to bottom (DESIGN.md Window: Layout). */
const FRAME = ["TabIntro", "SearchRow", "ListArea", "Bulk", "StatusBar"] as const;

/** Where each frame part opens in a tab's JSX. */
function framePositions(source: string): number[] {
  return FRAME.map((part) => source.indexOf(`<${part}`));
}

describe("tab frame (no layout shift between tabs, DESIGN.md Motion)", () => {
  test.each(Object.entries(TABS))("%s renders the shared frame in order", (_, source) => {
    const positions = framePositions(source);
    expect(positions.every((at) => at !== -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  test.each(Object.entries(TABS))(
    "%s puts nothing between search and list but the error banner",
    (_, source) => {
      const between = source.slice(source.indexOf("</SearchRow>"), source.indexOf("<ListArea"));
      const tags = [...between.matchAll(/<([A-Z]\w*)/g)].map((match) => match[1]);
      expect(tags).toEqual(["ListError"]);
    },
  );

  test("the status bar is the same on every tab", () => {
    for (const source of Object.values(TABS)) expect(source).toContain("<StatusBar />");
  });

  test("the intro sentence block has a fixed two-line height", () => {
    const intro = read("./tab-intro.tsx");
    expect(intro).toContain("h-[calc(2*var(--text-body--line-height))]");
    expect(intro).toContain("line-clamp-2");
  });

  test("the search row has a fixed height and the list keeps its scrollbar gutter", () => {
    expect(read("./search-field.tsx")).toMatch(
      /function SearchRow[\s\S]*className="[^"]*\bh-7\.5\b/,
    );
    expect(read("./row.tsx")).toContain("[scrollbar-gutter:stable]");
  });

  test("the tab fade changes opacity only", () => {
    const css = read("../../index.css");
    const keyframes = css.slice(css.indexOf("@keyframes tab-in"));
    const body = keyframes.slice(0, keyframes.indexOf("}\n  }") + 1);
    expect(body).toMatch(/opacity/);
    expect(body).not.toMatch(/transform|translate|height|margin|padding/);
  });
});
