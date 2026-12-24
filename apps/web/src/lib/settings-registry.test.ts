import { describe, expect, it } from "vite-plus/test";

import {
  SETTINGS_NAV_GROUPS,
  SETTINGS_OVERVIEW,
  SETTINGS_SECTIONS,
  settingsPathFor,
} from "./settings-registry.ts";

describe("settings registry", () => {
  it("keeps paths unique and covers every non-index section in the overview", () => {
    const hrefs = SETTINGS_SECTIONS.map(({ href }) => href);
    const nonIndexHrefs = hrefs.filter((href) => href !== "/settings/admin");
    const overviewHrefs = SETTINGS_OVERVIEW.map(({ href }) => href);

    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(overviewHrefs).toHaveLength(nonIndexHrefs.length);
    expect(overviewHrefs.toSorted()).toStrictEqual(nonIndexHrefs.toSorted());
  });

  it("preserves the existing sidebar grouping and order", () => {
    expect(
      SETTINGS_NAV_GROUPS.map((group) => ({
        hrefs: group.items.map(({ href }) => href),
        label: group.label,
      }))
    ).toStrictEqual([
      {
        hrefs: [
          "/settings/admin",
          "/settings/admin/posts",
          "/settings/admin/micro",
          "/settings/admin/diary",
          "/settings/admin/projects",
          "/settings/admin/albums",
          "/settings/admin/changelog",
          "/settings/admin/timeline",
          "/settings/admin/taxonomy",
        ],
        label: "内容",
      },
      {
        hrefs: [
          "/settings/admin/tools",
          "/settings/admin/devices",
          "/settings/admin/skills",
          "/settings/admin/friends",
        ],
        label: "工具箱",
      },
      {
        hrefs: [
          "/settings/admin/authors",
          "/settings/admin/profile",
          "/settings/security",
          "/settings/two-factor",
          "/settings/password",
        ],
        label: "账号",
      },
      {
        hrefs: ["/settings/api"],
        label: "集成",
      },
    ]);
  });

  it("preserves the existing overview card order with the API entry included", () => {
    expect(SETTINGS_OVERVIEW.map(({ href }) => href)).toStrictEqual([
      "/settings/admin/posts",
      "/settings/admin/micro",
      "/settings/admin/diary",
      "/settings/admin/projects",
      "/settings/admin/changelog",
      "/settings/admin/albums",
      "/settings/admin/timeline",
      "/settings/admin/tools",
      "/settings/admin/devices",
      "/settings/admin/skills",
      "/settings/admin/friends",
      "/settings/admin/profile",
      "/settings/security",
      "/settings/password",
      "/settings/two-factor",
      "/settings/api",
      "/settings/admin/authors",
      "/settings/admin/taxonomy",
    ]);
  });

  it("resolves the most specific section for navigation and falls back to the index", () => {
    expect(settingsPathFor("/settings/admin/posts/123")).toBe(
      "/settings/admin/posts"
    );
    expect(settingsPathFor("/settings/admin/unknown")).toBe("/settings/admin");
    expect(settingsPathFor("/settings/api/new")).toBe("/settings/api");
    expect(settingsPathFor("/settings/unknown")).toBe("/settings/admin");
  });
});
