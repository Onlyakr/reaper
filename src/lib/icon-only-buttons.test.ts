import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vite-plus/test";

const SRC = fileURLToPath(new URL("..", import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

/** An element whose only child is one `<Icon … />`: `<X …><Icon … /></X>`. */
const ICON_ONLY = /<Icon\b[^>]*\/>\s*<\/([\w.]+)>/g;
/** What can be pressed: buttons, and the primitives' triggers and close buttons that render one. */
const PRESSABLE = /^(button|Button|[\w.]*Trigger|[\w.]*Close)$/;

/**
 * The opening tags of elements whose only child is an Icon and that have no accessible name. The
 * name may sit on the element or on what it renders (`render={<Button aria-label=… />}`).
 */
function unnamedIconOnly(source: string): string[] {
  const unnamed: string[] = [];
  for (const match of source.matchAll(ICON_ONLY)) {
    const close = match[1];
    if (!PRESSABLE.test(close)) continue;
    const before = source.slice(0, match.index);
    const open = before.lastIndexOf(`<${close}`);
    if (open === -1) continue;
    const tag = before.slice(open);
    if (!/>\s*$/.test(tag)) continue;
    if (!/aria-label(ledby)?=/.test(tag)) unnamed.push(tag.split("\n")[0].trim());
  }
  return unnamed;
}

describe("unnamedIconOnly", () => {
  test("finds an icon-only button with no name", () => {
    expect(unnamedIconOnly(`<Button size="icon"><Icon icon={X} /></Button>`)).toEqual([
      `<Button size="icon">`,
    ]);
  });

  test("accepts a name on the element or on what it renders", () => {
    expect(unnamedIconOnly(`<Button aria-label="Clear"><Icon icon={X} /></Button>`)).toEqual([]);
    expect(
      unnamedIconOnly(
        `<TooltipTrigger render={<Button aria-label="Help" />}>\n  <Icon icon={X} />\n</TooltipTrigger>`,
      ),
    ).toEqual([]);
  });

  test("ignores an icon next to a label, and icons in things that cannot be pressed", () => {
    expect(unnamedIconOnly(`<Button><Icon icon={X} />Back</Button>`)).toEqual([]);
    expect(unnamedIconOnly(`<span className="tile"><Icon icon={X} /></span>`)).toEqual([]);
  });

  test("covers primitive triggers and close buttons", () => {
    expect(
      unnamedIconOnly(
        `<DialogPrimitive.Close render={<Button />}><Icon icon={X} /></DialogPrimitive.Close>`,
      ),
    ).toEqual([`<DialogPrimitive.Close render={<Button />}>`]);
  });
});

describe("icon-only buttons in src", () => {
  test("every one has an accessible name (VoiceOver reads it; DESIGN.md Accessibility)", () => {
    const problems = sourceFiles(SRC).flatMap((file) =>
      unnamedIconOnly(readFileSync(file, "utf8")).map((tag) => `${relative(SRC, file)}: ${tag}`),
    );
    expect(problems).toEqual([]);
  });
});
