import { describe, expect, test } from "vite-plus/test";
import { memoryParts } from "./format";

const shown = (bytes: number) => {
  const { value, decimals, unit } = memoryParts(bytes);
  return `${value.toFixed(decimals)} ${unit}`;
};

describe("memoryParts", () => {
  test("keeps small sizes in bytes", () => {
    expect(shown(0)).toBe("0 B");
    expect(shown(1023)).toBe("1023 B");
  });

  test("uses binary units with one decimal below 10", () => {
    expect(shown(1024)).toBe("1.0 KB");
    expect(shown(1536 * 1024)).toBe("1.5 MB");
    expect(shown(1.4 * 1024 ** 3)).toBe("1.4 GB");
  });

  test("drops the decimal from 10 up", () => {
    expect(shown(812 * 1024)).toBe("812 KB");
    expect(shown(250 * 1024 ** 2)).toBe("250 MB");
  });

  test("splits the number from its unit, so the number alone can roll", () => {
    expect(memoryParts(812 * 1024)).toEqual({ value: 812, decimals: 0, unit: "KB" });
  });
});
