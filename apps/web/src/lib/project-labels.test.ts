import { describe, expect, it } from "vite-plus/test";

import {
  projectLinks,
  projectStageLabel,
  projectStatusLabel,
} from "./project-labels.ts";

describe(projectStatusLabel, () => {
  it("translates known statuses and preserves unknown ones", () => {
    expect(projectStatusLabel("active")).toBe("进行中");
    expect(projectStatusLabel("archived")).toBe("已归档");
    expect(projectStatusLabel("planned")).toBe("计划中");
    expect(projectStatusLabel("wip")).toBe("筹备中");
    expect(projectStatusLabel("maintenance")).toBe("maintenance");
  });
});

describe(projectStageLabel, () => {
  it("uses the public English stage labels and preserves unknown ones", () => {
    expect(projectStageLabel("active")).toBe("Active");
    expect(projectStageLabel("archived")).toBe("Archived");
    expect(projectStageLabel("planned")).toBe("Planned");
    expect(projectStageLabel("wip")).toBe("In progress");
    expect(projectStageLabel("maintenance")).toBe("maintenance");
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
      { href: "https://example.com/project", label: "Visit" },
      { href: "https://github.com/example/project", label: "Source" },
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
        label: "Visit",
      },
    ]);
  });

  it("omits empty values", () => {
    expect(projectLinks({ link: "  ", repo: null })).toStrictEqual([]);
  });
});
