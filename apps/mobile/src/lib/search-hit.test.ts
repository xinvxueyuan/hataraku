import { describe, expect, it } from "vite-plus/test";

import { searchHitHref } from "#src/lib/search-hit.ts";

const base = {
  albumId: null,
  description: null,
  id: "hit-1",
  postId: null,
  slug: null,
  title: "测试条目",
} as const;

describe(searchHitHref, () => {
  it("routes each toolbox result to its shelf", () => {
    expect([
      searchHitHref({ ...base, kind: "tool" }),
      searchHitHref({ ...base, kind: "device" }),
      searchHitHref({ ...base, kind: "skill" }),
      searchHitHref({ ...base, kind: "friend" }),
    ]).toStrictEqual([
      "/toolbox/tools",
      "/toolbox/devices",
      "/toolbox/skills",
      "/toolbox/friends",
    ]);
  });

  it("uses a slug for content pages and falls back to the id", () => {
    expect(
      searchHitHref({
        ...base,
        albumId: 7,
        kind: "album",
        slug: null,
      })
    ).toBe("/albums/7");
    expect(
      searchHitHref({
        ...base,
        albumId: 7,
        kind: "album",
        slug: "summer",
      })
    ).toBe("/albums/summer");
    expect(
      searchHitHref({
        ...base,
        kind: "post",
        postId: 12,
        slug: "release-notes",
      })
    ).toBe("/blog/release-notes");
    expect(
      searchHitHref({
        ...base,
        kind: "post",
        postId: 12,
        slug: null,
      })
    ).toBe("/blog/12");
  });

  it("keeps fragment and encoded detail destinations", () => {
    expect(searchHitHref({ ...base, kind: "changelog", slug: "v1-2" })).toBe(
      "/changelog#v1-2"
    );
    expect(
      searchHitHref({ ...base, kind: "timeline", slug: "first post" })
    ).toBe("/about#timeline-first%20post");
    expect(searchHitHref({ ...base, kind: "diary", slug: "a day" })).toBe(
      "/diary/a%20day"
    );
    expect(searchHitHref({ ...base, kind: "note", slug: null })).toBe("/notes");
    expect(searchHitHref({ ...base, kind: "project", slug: "xinvstar" })).toBe(
      "/projects/xinvstar"
    );
  });

  it("encodes user-visible characters in every slug-based destination", () => {
    const encoded = "%E6%97%A5%E5%B8%B8%20%E8%AE%B0%E5%BD%95";

    expect([
      searchHitHref({ ...base, kind: "note", slug: "日常 记录" }),
      searchHitHref({ ...base, kind: "project", slug: "日常 记录" }),
      searchHitHref({
        ...base,
        albumId: 1,
        kind: "album",
        slug: "日常 记录",
      }),
      searchHitHref({
        ...base,
        kind: "post",
        postId: 1,
        slug: "日常 记录",
      }),
    ]).toStrictEqual([
      `/notes/${encoded}`,
      `/projects/${encoded}`,
      `/albums/${encoded}`,
      `/blog/${encoded}`,
    ]);
  });
});
