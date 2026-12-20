import { describe, expect, it } from "vite-plus/test";

import { buildSearchView, emptySearchReason } from "./search-view.ts";

describe(buildSearchView, () => {
  it("keeps the existing section order and each section's incoming hit order", () => {
    const hits = [
      { id: "friend-1", kind: "friend" },
      { id: "note-1", kind: "note" },
      { id: "post-2", kind: "post" },
      { id: "album-1", kind: "album" },
      { id: "diary-1", kind: "diary" },
      { id: "tool-1", kind: "tool" },
      { id: "project-1", kind: "project" },
      { id: "changelog-1", kind: "changelog" },
      { id: "skill-1", kind: "skill" },
      { id: "timeline-1", kind: "timeline" },
      { id: "post-1", kind: "post" },
      { id: "device-1", kind: "device" },
    ] as const;

    const view = buildSearchView({
      docHits: [],
      query: "q",
      result: { items: hits, total: hits.length },
    });

    expect(
      view.sections.map(({ hits: sectionHits, id, slot }) => ({
        id,
        ids: sectionHits.map((hit) => hit.id),
        slot,
      }))
    ).toStrictEqual([
      {
        id: "search-posts-heading",
        ids: ["post-2", "post-1"],
        slot: "search-results",
      },
      {
        id: "search-notes-heading",
        ids: ["note-1"],
        slot: "search-notes",
      },
      {
        id: "search-diary-heading",
        ids: ["diary-1"],
        slot: "search-diary",
      },
      {
        id: "search-projects-heading",
        ids: ["project-1"],
        slot: "search-projects",
      },
      {
        id: "search-albums-heading",
        ids: ["album-1"],
        slot: "search-albums",
      },
      {
        id: "search-changelog-heading",
        ids: ["changelog-1"],
        slot: "search-changelog",
      },
      {
        id: "search-timeline-heading",
        ids: ["timeline-1"],
        slot: "search-timeline",
      },
      {
        id: "search-toolbox-heading",
        ids: ["friend-1", "tool-1", "skill-1", "device-1"],
        slot: "search-toolbox",
      },
    ]);
  });

  it("classifies empty results by the most actionable reason", () => {
    expect([
      emptySearchReason("a", 0),
      emptySearchReason("ab", 0),
      emptySearchReason("a".repeat(24), 0),
      emptySearchReason("a".repeat(25), 0),
      emptySearchReason("a".repeat(25), 2),
    ]).toStrictEqual([
      "query-too-short",
      "no-match",
      "no-match",
      "query-too-long",
      "page-exhausted",
    ]);
  });

  it("counts docs with site hits and exposes the empty-state reason", () => {
    const withDocs = buildSearchView({
      docHits: [{ score: 3, slug: "deploying", title: "发布与部署" }],
      query: "部署",
      result: { items: [], total: 0 },
    });

    expect(withDocs.emptyReason).toBeNull();
    expect(withDocs.summary).toStrictEqual({
      docCount: 1,
      siteCount: 0,
      total: 1,
    });

    const exhausted = buildSearchView({
      docHits: [],
      query: "ab",
      result: { items: [], total: 5 },
    });

    expect(exhausted.emptyReason).toBe("page-exhausted");

    const idle = buildSearchView({
      docHits: [],
      query: "",
      result: null,
    });

    expect(idle).toStrictEqual({
      docHits: [],
      emptyReason: null,
      sections: [],
      summary: null,
    });
  });
});
