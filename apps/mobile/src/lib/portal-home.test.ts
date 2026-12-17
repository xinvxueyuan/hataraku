import { describe, expect, it } from "vite-plus/test";

import {
  buildPortalHome,
  FALLBACK_PORTAL_HOME,
  formatPortalDate,
  portalUrl,
  searchPortalUrl,
} from "#src/lib/portal-home.ts";

const profile = {
  description: "个人站点说明",
  hero: {
    badge: "工程 · 设计",
    cta: "进入写作",
    ctaHref: "/blog",
    description: "首屏介绍",
    meta: "已更新 {posts} 篇 · 每周二推送",
    title: "夜行栈 NightStack",
  },
  name: "夜行栈",
  nameEn: "NightStack",
  tagline: "昼构建 / 夜沉思",
};

describe(formatPortalDate, () => {
  it("formats a date in the site's Chinese calendar style", () => {
    expect(formatPortalDate("2026-12-16")).toBe("2026年12月16日");
  });

  it("drops empty and invalid values", () => {
    expect(formatPortalDate(null)).toBeNull();
    expect(formatPortalDate("not-a-date")).toBeNull();
  });
});

describe("portal URLs", () => {
  it("joins site paths to the configured origin", () => {
    expect(portalUrl("https://blog.example.com", "/blog")).toBe(
      "https://blog.example.com/blog"
    );
  });

  it("keeps an absolute destination intact", () => {
    expect(
      portalUrl("https://blog.example.com", "https://github.com/example")
    ).toBe("https://github.com/example");
  });

  it("encodes a search query and omits an empty one", () => {
    expect(searchPortalUrl("https://blog.example.com", "agent 工作流")).toBe(
      "https://blog.example.com/search?q=agent+%E5%B7%A5%E4%BD%9C%E6%B5%81"
    );
    expect(searchPortalUrl("https://blog.example.com", "  ")).toBe(
      "https://blog.example.com/search"
    );
  });
});

describe(buildPortalHome, () => {
  it("keeps the complete reference page before any API data arrives", () => {
    const home = buildPortalHome({});

    expect(home.brand.title).toBe("夜行栈 NightStack");
    expect(home.hero).toStrictEqual(FALLBACK_PORTAL_HOME.hero);
    expect(home.writing.posts).toHaveLength(3);
    expect(home.modules.map(({ key }) => key)).toStrictEqual([
      "writing",
      "docs",
      "projects",
      "albums",
      "toolbox",
      "archive",
      "taxonomy",
    ]);
    expect(home.recentDoc).toMatchObject({
      date: "2026年12月16日",
      href: "/docs/deploying",
      title: "发布与部署",
    });
  });

  it("merges live profile, writing, and module counts", () => {
    const home = buildPortalHome({
      albums: {
        items: [{ id: 7, slug: "trip", title: "夏天" }],
        total: 1,
      },
      devices: { total: 2 },
      friends: [{}, {}],
      profile,
      projects: {
        items: [{ slug: "xinvstar", title: "xinvStar" }],
        total: 3,
      },
      skills: [{}, {}, {}],
      tools: { items: [{ name: "Raycast" }], total: 4 },
      writing: {
        items: [
          {
            id: 12,
            publishedAt: new Date("2026-11-02T04:00:00.000Z"),
            readingMinutes: 5,
            slug: null,
            title: "新的文章",
          },
        ],
        total: 40,
      },
    });

    expect({
      albums: home.modules.find(({ key }) => key === "albums"),
      meta: home.hero.meta,
      post: home.writing.posts[0],
      projects: home.modules.find(({ key }) => key === "projects"),
      toolbox: home.modules.find(({ key }) => key === "toolbox"),
      writing: home.modules.find(({ key }) => key === "writing"),
    }).toMatchObject({
      albums: {
        description: "夏天",
        href: "/albums/trip",
        meta: "1 本",
      },
      meta: "已更新 40 篇 · 每周二推送",
      post: {
        date: "2026年11月2日",
        href: "/blog/12",
        id: 12,
        readingMinutes: 5,
        title: "新的文章",
      },
      projects: {
        description: "xinvStar",
        meta: "3 个",
      },
      toolbox: {
        description: "Raycast",
        meta: "11 项",
      },
      writing: {
        description: "新的文章",
        meta: "40 篇",
      },
    });
  });

  it("hides empty modules instead of showing zero counts", () => {
    const home = buildPortalHome({
      albums: { items: [], total: 0 },
      devices: { total: 0 },
      friends: [],
      projects: { items: [], total: 0 },
      skills: [],
      tools: { items: [], total: 0 },
    });

    expect(home.modules.map(({ key }) => key)).toStrictEqual([
      "writing",
      "docs",
      "archive",
      "taxonomy",
    ]);
  });

  it("prefers a profile title and falls back to the joined brand name", () => {
    const withoutHero = buildPortalHome({
      profile: { ...profile, hero: null },
    });

    expect(withoutHero.hero).toMatchObject({
      badge: null,
      cta: null,
      heading: "夜行栈 NightStack",
      meta: null,
    });
  });
});
