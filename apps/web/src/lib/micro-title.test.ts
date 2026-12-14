import { describe, expect, it } from "vite-plus/test";

import { microTitle } from "#src/lib/micro-title.ts";

describe(microTitle, () => {
  it("collapses whitespace and keeps a short note whole", () => {
    expect(microTitle("  正在听：\n Nujabes  ")).toBe("正在听： Nujabes");
  });

  it("bounds a long note and marks the cut", () => {
    const title = microTitle("微言".repeat(100), 10);

    expect(title).toBe(`${"微言".repeat(5)}…`);
  });

  it("gives an empty note a stable title", () => {
    expect(microTitle("   ")).toBe("微言");
  });
});
