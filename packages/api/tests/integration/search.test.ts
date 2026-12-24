import { eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vite-plus/test";

import { posts } from "@hataraku/db/schema/posts";

import { createSearchIndex } from "#src/search/orama.ts";

import { createClient, db, signUp } from "../support/api.ts";
import { seedBlog } from "../support/fixtures.ts";

const client = createClient();

await seedBlog(db);

const slugs = async (q: string) => {
  const result = await client.search.query({ q });

  return result.items.map((hit) => hit.slug);
};

const rscHit = async (q: string) => {
  const result = await client.search.query({ q });

  return result.items.find((hit) => hit.slug === "rsc");
};

describe("search.query", () => {
  it("finds an ASCII term", async () => {
    const result = await client.search.query({ q: "React" });

    expect(result.items.map((hit) => hit.slug)).toContain("rsc");
    expect(result.query).toBe("React");
    expect(result).not.toHaveProperty("fallback");
  });

  it("matches an ASCII prefix, so a half-typed word already finds the post", async () => {
    await expect(slugs("Rea")).resolves.toContain("rsc");
    await expect(slugs("monorep")).resolves.toContain("rsc");
    await expect(slugs("okl")).resolves.toContain("oklch");
  });

  it.each(["限流", "网关", "限流网关", "状态层"])(
    "finds the Chinese run in the body with %j",
    async (q) => {
      await expect(slugs(q)).resolves.toContain("rsc");
    }
  );

  it("matches a single Chinese character", async () => {
    await expect(slugs("限")).resolves.toContain("rsc");
    await expect(slugs("网")).resolves.toContain("rsc");
  });

  /**
   * The regression this file exists for. 「存在」 lives in another post, so a filter that only
   * shares tokens would return it; the AND across every token (and its prefix) keeps the result 0.
   */
  it("returns nothing for a phrase that only shares tokens with other posts", async () => {
    const result = await client.search.query({ q: "不存在的词xyz" });

    expect(result.items).toStrictEqual([]);
    expect(result.total).toBe(0);
  });

  it("does not return a draft", async () => {
    const result = await client.search.query({ q: "草稿正文" });

    expect(result.items).toStrictEqual([]);
  });

  it.each(["a & b", "x:y", "' OR 1=1--", "!", "(", "*", "\\", "a&b"])(
    "treats %j as data, not as tsquery syntax",
    async (q) => {
      const result = await client.search.query({ q });

      expect(result.query).toBe(q);
      expect(result.total).toBeTypeOf("number");
    }
  );

  it("ranks the hit and reports a page envelope", async () => {
    const result = await client.search.query({ pageSize: 1, q: "React" });

    expect(result.items[0]?.rank).toBeGreaterThan(0);
    expect(result.items[0]?.id).toBeTypeOf("string");
    expect(result.items[0]?.postId).toBeTypeOf("number");
    expect(result.items[0]).toMatchObject({ slug: "rsc", slugOnly: false });
    expect(result).toMatchObject({ page: 1, pageSize: 1, totalPages: 1 });
  });

  it("keeps the target post first for a Chinese query", async () => {
    const result = await client.search.query({ q: "限流" });

    expect(result.items[0]?.slug).toBe("rsc");
  });

  it("returns the article-list context with each hit", async () => {
    const hit = await rscHit("React");

    expect(hit).toMatchObject({ categorySlug: "frontend", slug: "rsc" });
    expect(hit?.tags).toContain("react");
    expect(hit?.readingMinutes).toBeTypeOf("number");
  });

  it("breaks a relevance tie by publish date, newest first", async () => {
    const token = `tiebreak${Date.now()}`;

    const common = {
      bodyMd: token,
      description: token,
      published: true,
      title: "Tie break probe",
    };

    const rows = await db
      .insert(posts)
      .values([
        {
          authorId: "fixture-owner",
          ...common,
          publishedAt: new Date("2020-01-01T00:00:00.000Z"),
          slug: `tie-old-${token}`,
        },
        {
          authorId: "fixture-owner",
          ...common,
          publishedAt: new Date("2021-01-01T00:00:00.000Z"),
          slug: `tie-new-${token}`,
        },
      ])
      .returning({ id: posts.id, slug: posts.slug });

    try {
      const result = await client.search.query({ q: token });

      const hits = result.items.filter((item) =>
        rows.some((row) => String(row.id) === item.id)
      );

      expect(hits).toHaveLength(2);
      expect(hits[0]?.rank).toBe(hits[1]?.rank);
      expect(hits.map((hit) => hit.slug)).toStrictEqual([
        rows[1]?.slug,
        rows[0]?.slug,
      ]);
    } finally {
      await db.delete(posts).where(
        inArray(
          posts.id,
          rows.map((row) => row.id)
        )
      );
    }
  });

  it("treats a blank query as no query at all", async () => {
    const result = await client.search.query({ q: "   " });

    expect(result).toMatchObject({ query: "", total: 0 });
  });

  it("returns an empty page past the end", async () => {
    const result = await client.search.query({
      page: 5,
      pageSize: 1,
      q: "React",
    });

    expect(result.items).toStrictEqual([]);
    expect(result.total).toBe(1);
  });

  it("finds a micro note and reports its kind", async () => {
    const result = await client.search.query({ q: "Nujabes" });
    const note = result.items.find((item) => item.kind === "note");

    expect(note).toMatchObject({
      kind: "note",
      postId: null,
      slug: "micro-music",
    });
  });

  it("finds a micro note by its music metadata", async () => {
    const result = await client.search.query({ q: "Luv(sic) Part 3" });

    const note = result.items.find(
      (item) => item.kind === "note" && item.slug === "micro-music"
    );

    expect(note?.snippet?.text).toContain("Luv(sic) Part 3");
  });

  it("finds a project and reports its kind", async () => {
    const result = await client.search.query({ q: "Murmur" });
    const project = result.items.find((item) => item.kind === "project");

    expect(project).toMatchObject({
      kind: "project",
      postId: null,
      slug: "murmur",
    });
  });

  it("finds a tool and reports its kind", async () => {
    const result = await client.search.query({ q: "Figma" });
    const tool = result.items.find((item) => item.kind === "tool");

    expect(tool).toMatchObject({
      kind: "tool",
      postId: null,
      slug: "figma",
    });
  });

  it("finds a device by a spec line", async () => {
    const result = await client.search.query({ q: "M4 Pro" });
    const device = result.items.find((item) => item.kind === "device");

    expect(device).toMatchObject({
      kind: "device",
      postId: null,
      slug: "macbook",
    });
  });

  it("finds a skill and reports its kind", async () => {
    const result = await client.search.query({ q: "TypeScript" });
    const skill = result.items.find((item) => item.kind === "skill");

    expect(skill).toMatchObject({
      kind: "skill",
      postId: null,
      slug: "typescript",
    });
  });

  it("finds a friend and reports its kind", async () => {
    const result = await client.search.query({ q: "张三" });
    const friend = result.items.find((item) => item.kind === "friend");

    expect(friend).toMatchObject({
      kind: "friend",
      postId: null,
      slug: "zhangsan",
    });
  });

  it("finds an album and carries the numeric id its route needs", async () => {
    const result = await client.search.query({ q: "日本 2026" });
    const album = result.items.find((item) => item.kind === "album");

    expect(album?.albumId).toBeTypeOf("number");
    expect(album).toMatchObject({
      kind: "album",
      postId: null,
      slug: "japan",
    });
  });

  it("finds an album by a photo caption", async () => {
    const result = await client.search.query({ q: "第一天" });
    const album = result.items.find((item) => item.kind === "album");

    expect(album).toMatchObject({ kind: "album", slug: "japan" });
  });

  it("finds a changelog release by version and by change text", async () => {
    const byVersion = await client.search.query({ q: "v3.0" });
    const byChange = await client.search.query({ q: "斜切 Hero" });

    expect(
      byVersion.items.find((item) => item.kind === "changelog")
    ).toMatchObject({ kind: "changelog", slug: "v3" });
    expect(
      byChange.items.find((item) => item.kind === "changelog")
    ).toMatchObject({ kind: "changelog", slug: "v3" });
  });

  it("finds a timeline entry and reports its kind", async () => {
    const result = await client.search.query({ q: "搬了新家" });
    const entry = result.items.find((item) => item.kind === "timeline");

    expect(entry).toMatchObject({
      kind: "timeline",
      postId: null,
      slug: "moved",
    });
  });

  it("finds a diary entry and reports its kind", async () => {
    const result = await client.search.query({ q: "流场调好了" });
    const entry = result.items.find((item) => item.kind === "diary");

    expect(entry).toMatchObject({
      kind: "diary",
      postId: null,
      slug: "diary-1",
    });
  });

  it("rebuilds the index after a micro note is edited", async () => {
    const owner = await signUp();
    const oldToken = `old${crypto.randomUUID().slice(0, 8)}`;
    const newToken = `new${crypto.randomUUID().slice(0, 8)}`;

    const created = await owner.content.micro.create({
      content: oldToken,
      published: true,
    });

    const before = await client.search.query({ q: oldToken });
    expect(before.items.some((hit) => hit.id === created.id)).toBeTruthy();

    await owner.content.micro.update({ content: newToken, id: created.id });

    const old = await client.search.query({ q: oldToken });
    expect(old.items.some((hit) => hit.id === created.id)).toBeFalsy();

    const after = await client.search.query({ q: newToken });
    expect(after.items.some((hit) => hit.id === created.id)).toBeTruthy();

    await owner.content.micro.remove({ id: created.id });
  });

  it("rebuilds the index after a toolbox row is edited", async () => {
    const owner = await signUp();
    const oldToken = `oldt${crypto.randomUUID().slice(0, 8)}`;
    const newToken = `newt${crypto.randomUUID().slice(0, 8)}`;

    const created = await owner.content.tools.create({
      category: "dev",
      description: oldToken,
      name: `Tool ${oldToken}`,
      published: true,
    });

    const before = await client.search.query({ q: oldToken });
    expect(before.items.some((hit) => hit.id === created.id)).toBeTruthy();

    await owner.content.tools.update({
      description: newToken,
      id: created.id,
      name: `Tool ${newToken}`,
    });

    const old = await client.search.query({ q: oldToken });
    expect(old.items.some((hit) => hit.id === created.id)).toBeFalsy();

    const after = await client.search.query({ q: newToken });
    expect(after.items.some((hit) => hit.id === created.id)).toBeTruthy();

    await owner.content.tools.remove({ id: created.id });
  });

  it("rebuilds the index after an album is edited", async () => {
    const owner = await signUp();
    const oldToken = `olda${crypto.randomUUID().slice(0, 8)}`;
    const newToken = `newa${crypto.randomUUID().slice(0, 8)}`;

    const created = await owner.media.albums.create({
      date: "2026-01-01",
      description: oldToken,
      published: true,
      title: `Album ${oldToken}`,
    });

    const before = await client.search.query({ q: oldToken });
    expect(
      before.items.some(
        (hit) => hit.kind === "album" && hit.albumId === created.id
      )
    ).toBeTruthy();

    await owner.media.albums.update({
      description: newToken,
      id: created.id,
      title: `Album ${newToken}`,
    });

    const old = await client.search.query({ q: oldToken });
    expect(
      old.items.some(
        (hit) => hit.kind === "album" && hit.albumId === created.id
      )
    ).toBeFalsy();

    const after = await client.search.query({ q: newToken });
    expect(
      after.items.some(
        (hit) => hit.kind === "album" && hit.albumId === created.id
      )
    ).toBeTruthy();

    await owner.media.albums.remove({ id: created.id });
  });

  it("rebuilds the index after an album photo caption is edited", async () => {
    const owner = await signUp();
    const oldToken = `oldp${crypto.randomUUID().slice(0, 8)}`;
    const newToken = `newp${crypto.randomUUID().slice(0, 8)}`;

    const album = await owner.media.albums.create({
      date: "2026-01-01",
      published: true,
      title: `Photo album ${crypto.randomUUID().slice(0, 8)}`,
    });

    const photo = await owner.media.albums.photos.create({
      albumId: album.id,
      imageKey: "albums/test/caption.webp",
      title: oldToken,
    });

    const before = await client.search.query({ q: oldToken });
    expect(
      before.items.some(
        (hit) => hit.kind === "album" && hit.albumId === album.id
      )
    ).toBeTruthy();

    await owner.media.albums.photos.update({
      id: photo.id,
      title: newToken,
    });

    const old = await client.search.query({ q: oldToken });
    expect(
      old.items.some((hit) => hit.kind === "album" && hit.albumId === album.id)
    ).toBeFalsy();

    const after = await client.search.query({ q: newToken });
    expect(
      after.items.some(
        (hit) => hit.kind === "album" && hit.albumId === album.id
      )
    ).toBeTruthy();

    await owner.media.albums.remove({ id: album.id });
  });

  it("rebuilds the index after a changelog entry is edited", async () => {
    const owner = await signUp();
    const oldToken = `oldc${crypto.randomUUID().slice(0, 8)}`;
    const newToken = `newc${crypto.randomUUID().slice(0, 8)}`;

    const created = await owner.content.changelog.create({
      changes: [oldToken],
      releasedAt: "2026-01-01",
      version: `chg-${crypto.randomUUID().slice(0, 8)}`,
    });

    const before = await client.search.query({ q: oldToken });
    expect(
      before.items.some(
        (hit) => hit.kind === "changelog" && hit.slug === created.slug
      )
    ).toBeTruthy();

    await owner.content.changelog.update({
      changes: [newToken],
      id: created.id,
    });

    const old = await client.search.query({ q: oldToken });
    expect(
      old.items.some(
        (hit) => hit.kind === "changelog" && hit.slug === created.slug
      )
    ).toBeFalsy();

    const after = await client.search.query({ q: newToken });
    expect(
      after.items.some(
        (hit) => hit.kind === "changelog" && hit.slug === created.slug
      )
    ).toBeTruthy();

    await owner.content.changelog.remove({ id: created.id });
  });

  it("rebuilds the index after a timeline entry is edited", async () => {
    const owner = await signUp();
    const oldToken = `oldt${crypto.randomUUID().slice(0, 8)}`;
    const newToken = `newt2${crypto.randomUUID().slice(0, 8)}`;

    const created = await owner.media.timeline.create({
      date: "2026-01-01",
      description: oldToken,
      published: true,
      title: `Timeline ${crypto.randomUUID().slice(0, 8)}`,
    });

    const before = await client.search.query({ q: oldToken });
    expect(
      before.items.some(
        (hit) => hit.kind === "timeline" && hit.id === created.id
      )
    ).toBeTruthy();

    await owner.media.timeline.update({
      description: newToken,
      id: created.id,
    });

    const old = await client.search.query({ q: oldToken });
    expect(
      old.items.some((hit) => hit.kind === "timeline" && hit.id === created.id)
    ).toBeFalsy();

    const after = await client.search.query({ q: newToken });
    expect(
      after.items.some(
        (hit) => hit.kind === "timeline" && hit.id === created.id
      )
    ).toBeTruthy();

    await owner.media.timeline.remove({ id: created.id });
  });

  it("rebuilds the index after a diary entry is edited", async () => {
    const owner = await signUp();
    const oldToken = `oldd${crypto.randomUUID().slice(0, 8)}`;
    const newToken = `newd${crypto.randomUUID().slice(0, 8)}`;

    const created = await owner.media.diary.create({
      content: oldToken,
      date: "2026-01-01",
      published: true,
      title: `Diary ${crypto.randomUUID().slice(0, 8)}`,
    });

    const before = await client.search.query({ q: oldToken });
    expect(
      before.items.some((hit) => hit.kind === "diary" && hit.id === created.id)
    ).toBeTruthy();

    await owner.media.diary.update({
      content: newToken,
      id: created.id,
    });

    const old = await client.search.query({ q: oldToken });
    expect(
      old.items.some((hit) => hit.kind === "diary" && hit.id === created.id)
    ).toBeFalsy();

    const after = await client.search.query({ q: newToken });
    expect(
      after.items.some((hit) => hit.kind === "diary" && hit.id === created.id)
    ).toBeTruthy();

    await owner.media.diary.remove({ id: created.id });
  });

  it("rejects a page size above the cap", async () => {
    await expect(
      client.search.query({ pageSize: 101, q: "React" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("returns a body snippet when the title and summary do not carry the query", async () => {
    const hit = await rscHit("限流");

    expect(hit?.snippet).not.toBeNull();
    expect(hit?.snippet?.text).toContain("限流");

    const snippet = hit?.snippet;

    if (snippet === null || snippet === undefined) {
      return;
    }

    expect(snippet.matches.length).toBeGreaterThan(0);

    for (const match of snippet.matches) {
      expect(
        snippet.text.slice(match.start, match.start + match.length)
      ).toHaveLength(match.length);
    }

    expect(
      snippet.matches.some((match) =>
        snippet.text
          .slice(match.start, match.start + match.length)
          .includes("限流")
      )
    ).toBeTruthy();
  });

  it("does not repeat a hit the title or summary already shows", async () => {
    await expect(rscHit("状态层")).resolves.toMatchObject({ snippet: null });
    await expect(rscHit("银弹")).resolves.toMatchObject({ snippet: null });
  });

  it("keeps a Latin word whole at the snippet boundary", async () => {
    const hit = await rscHit("supercalifragilistic");

    expect(hit?.snippet?.text).toContain("supercalifragilisticexpialidocious");
  });

  it("returns the body as plain text, so markup in it stays text", async () => {
    const hit = await rscHit("<b>&");
    const text = hit?.snippet?.text ?? "";

    expect(text).toContain("<b>&");
    expect(text).not.toContain("<mark");
  });

  it("indexes published content from every collection", async () => {
    const { documentCount } = await createSearchIndex(db);

    // Three posts, two notes, two diary entries, two projects, two albums, two releases, two
    // timeline entries and two rows on each toolbox shelf, plus the active author profiles.
    // The draft post is not indexed.
    const authors = await client.authors.list();
    expect(documentCount).toBe(23 + authors.length);
    const author = authors.find((entry) => entry.slug === "fixture-author");
    expect(author).toBeDefined();
    const result = await client.search.query({ q: "Fixture author" });
    expect(result.items).toContainEqual(
      expect.objectContaining({ kind: "author", slug: "fixture-author" })
    );
  });

  it("strips Markdown from the indexed body before building a snippet", async () => {
    const slug = "h60-plain-snippet";

    await db.insert(posts).values({
      authorId: "fixture-owner",
      bodyMd: [
        "## 标题",
        "",
        "**粗体** [链接](https://example.com) ![图](a.png)",
        "",
        "| 列 | 值 |",
        "| --- | --- |",
        "| 一 | 二 |",
        "",
        "---",
        "",
        "唯一词H60 与 `code`。",
      ].join("\n"),
      published: true,
      slug,
      title: "纯文本片段探针",
    });

    try {
      const result = await client.search.query({ q: "唯一词H60" });
      const hit = result.items.find((item) => item.slug === slug);
      const text = hit?.snippet?.text ?? "";

      expect(hit?.snippet).not.toBeNull();
      expect(text).toContain("唯一词H60");

      for (const forbidden of [
        "](",
        "|",
        "**",
        "__",
        "---",
        String.fromCodePoint(96),
      ]) {
        expect(text).not.toContain(forbidden);
      }

      expect(text).not.toMatch(/^#/u);
    } finally {
      await db.delete(posts).where(eq(posts.slug, slug));
    }
  });
});
