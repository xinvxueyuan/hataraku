import { describe, expect, it } from "vite-plus/test";

import { projectLinks, projectStatusLabel } from "./project-labels.ts";

describe(projectStatusLabel, () => {
  it("translates known statuses and preserves unknown ones", () => {
    expect(projectStatusLabel("active")).toBe("进行中");
    expect(projectStatusLabel("archived")).toBe("已归档");
    expect(projectStatusLabel("planned")).toBe("计划中");
    expect(projectStatusLabel("wip")).toBe("筹备中");
    expect(projectStatusLabel("maintenance")).toBe("maintenance");
  });
});

describe(projectLinks, () => {
  it("labels the site and the repository separately", () => {
    expect(
      projectLinks({
        link: "https://example.com/project",
        repo: "https://github.com/example/project",
      })
    ).toStrictEqual([
      { href: "https://example.com/project", label: "访问项目" },
      { href: "https://github.com/example/project", label: "源码" },
    ]);
  });

  it("deduplicates a URL used for both destinations", () => {
    expect(
      projectLinks({
        link: "https://github.com/example/project",
        repo: "https://github.com/example/project",
      })
    ).toStrictEqual([
      {
        href: "https://github.com/example/project",
        label: "访问项目",
      },
    ]);
  });

  it("omits empty values", () => {
    expect(projectLinks({ link: "  ", repo: null })).toStrictEqual([]);
  });
});
