import { describe, expect, it } from "vite-plus/test";

import { resolveHeroMeta } from "./hero-meta.ts";

describe(resolveHeroMeta, () => {
  it("replaces every posts token with the live count", () => {
    expect(resolveHeroMeta("已更新 {posts} 篇 · 共 {posts} 篇", 34)).toBe(
      "已更新 34 篇 · 共 34 篇"
    );
  });

  it("leaves copy without a token unchanged", () => {
    expect(resolveHeroMeta("每周二推送", 34)).toBe("每周二推送");
  });
});
