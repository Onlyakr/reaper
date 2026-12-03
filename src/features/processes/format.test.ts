import { describe, expect, test } from "vite-plus/test";
import { formatCpu, formatMemory } from "./format";

describe("formatMemory", () => {
  test("keeps small sizes in bytes", () => {
    expect(formatMemory(0)).toBe("0 B");
    expect(formatMemory(1023)).toBe("1023 B");
  });

  test("uses binary units with one decimal below 10", () => {
    expect(formatMemory(1024)).toBe("1.0 KB");
    expect(formatMemory(1536 * 1024)).toBe("1.5 MB");
    expect(formatMemory(1.4 * 1024 ** 3)).toBe("1.4 GB");
  });

  test("drops the decimal from 10 up", () => {
    expect(formatMemory(812 * 1024)).toBe("812 KB");
    expect(formatMemory(250 * 1024 ** 2)).toBe("250 MB");
  });
});

describe("formatCpu", () => {
  test("shows one decimal and can pass 100", () => {
    expect(formatCpu(0)).toBe("0.0%");
    expect(formatCpu(3.14159)).toBe("3.1%");
    expect(formatCpu(245)).toBe("245.0%");
  });
});
