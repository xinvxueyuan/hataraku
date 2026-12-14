import { describe, expect, it } from "vite-plus/test";

import { socialCardUrl } from "./social-card.ts";

describe(socialCardUrl, () => {
  it("includes the page title first and the optional card fields", () => {
    const url = socialCardUrl("https://example.com", {
      category: "工程",
      date: "2026-12-10",
      description: "把渲染边界画清楚。",
      title: "重新画一遍渲染边界",
    });

    expect(url).toBe(
      "https://example.com/api/og?title=%E9%87%8D%E6%96%B0%E7%94%BB%E4%B8%80%E9%81%8D%E6%B8%B2%E6%9F%93%E8%BE%B9%E7%95%8C&v=2&description=%E6%8A%8A%E6%B8%B2%E6%9F%93%E8%BE%B9%E7%95%8C%E7%94%BB%E6%B8%85%E6%A5%9A%E3%80%82&category=%E5%B7%A5%E7%A8%8B&date=2026-12-10"
    );
  });

  it("omits empty optional fields", () => {
    expect(
      socialCardUrl("https://example.com", {
        category: "",
        date: null,
        description: null,
        title: "文档",
      })
    ).toBe("https://example.com/api/og?title=%E6%96%87%E6%A1%A3&v=2");
  });
});
