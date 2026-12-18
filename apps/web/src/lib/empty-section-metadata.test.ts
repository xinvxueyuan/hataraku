import { describe, expect, it } from "vite-plus/test";

import { withEmptySectionRobots } from "./empty-section-metadata.ts";

const base = { title: "工具" };

describe(withEmptySectionRobots, () => {
  it("marks an empty collection noindex", async () => {
    const result = await withEmptySectionRobots(base, async () => {
      await Promise.resolve();

      return 0;
    });

    expect(result).toStrictEqual({
      robots: { follow: true, index: false },
      title: "工具",
    });
  });

  it("leaves a populated collection indexable", async () => {
    const result = await withEmptySectionRobots(base, async () => {
      await Promise.resolve();

      return 3;
    });

    expect(result).toStrictEqual(base);
  });

  it("leaves metadata untouched when the count fails", async () => {
    const result = await withEmptySectionRobots(base, async () => {
      await Promise.resolve();
      throw new Error("database unavailable");
    });

    expect(result).toStrictEqual(base);
  });
});
