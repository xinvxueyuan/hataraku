import { describe, expect, it } from "vite-plus/test";

import { filterAvailablePages, filterWithPosts } from "./sitemap-sections.ts";

const PAGES = [
  { path: "/" },
  { path: "/notes", requires: "notes" as const },
  { path: "/diary", requires: "diary" as const },
  { path: "/changelog", requires: "changelog" as const },
  { path: "/toolbox/tools", requires: "tools" as const },
  { path: "/toolbox/devices", requires: "devices" as const },
  { path: "/toolbox/skills", requires: "skills" as const },
  { path: "/toolbox/friends", requires: "friends" as const },
];

const NONE = {
  changelog: false,
  devices: false,
  diary: false,
  friends: false,
  notes: false,
  skills: false,
  tools: false,
} as const;

describe(filterAvailablePages, () => {
  it("keeps unconditional pages", () => {
    const result = filterAvailablePages(PAGES, NONE);

    expect(result).toStrictEqual([{ path: "/" }]);
  });

  it("keeps only the sections that have content", () => {
    const result = filterAvailablePages(PAGES, {
      ...NONE,
      diary: true,
      tools: true,
    });

    expect(result).toStrictEqual([
      { path: "/" },
      { path: "/diary", requires: "diary" },
      { path: "/toolbox/tools", requires: "tools" },
    ]);
  });

  it("restores a section once it has content", () => {
    const result = filterAvailablePages(PAGES, {
      changelog: true,
      devices: true,
      diary: true,
      friends: true,
      notes: true,
      skills: true,
      tools: true,
    });

    expect(result).toStrictEqual(PAGES);
  });
});

describe(filterWithPosts, () => {
  it("drops taxonomy rows without published articles", () => {
    expect(
      filterWithPosts([
        { postCount: 0, slug: "guides" },
        { postCount: 2, slug: "git" },
      ])
    ).toStrictEqual([{ postCount: 2, slug: "git" }]);
  });
});
