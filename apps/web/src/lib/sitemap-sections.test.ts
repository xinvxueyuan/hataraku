import { describe, expect, it } from "vite-plus/test";

import { filterAvailablePages } from "./sitemap-sections.ts";

const PAGES = [
  { path: "/" },
  { path: "/notes", requires: "notes" as const },
  { path: "/diary", requires: "diary" as const },
  { path: "/changelog", requires: "changelog" as const },
];

describe(filterAvailablePages, () => {
  it("keeps unconditional pages", () => {
    const result = filterAvailablePages(PAGES, {
      changelog: false,
      diary: false,
      notes: false,
    });

    expect(result).toStrictEqual([{ path: "/" }]);
  });

  it("keeps only the sections that have content", () => {
    const result = filterAvailablePages(PAGES, {
      changelog: false,
      diary: true,
      notes: false,
    });

    expect(result).toStrictEqual([
      { path: "/" },
      { path: "/diary", requires: "diary" },
    ]);
  });

  it("restores a section once it has content", () => {
    const result = filterAvailablePages(PAGES, {
      changelog: true,
      diary: true,
      notes: true,
    });

    expect(result).toStrictEqual(PAGES);
  });
});
