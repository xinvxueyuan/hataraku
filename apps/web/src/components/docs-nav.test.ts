import { describe, expect, it } from "vite-plus/test";

import { docSectionAnchor, docSectionOf, docsBySection } from "./docs-nav.ts";

describe(docSectionOf, () => {
  it("treats blank sections as omitted and trims real ones", () => {
    expect(docSectionOf({})).toBeUndefined();
    expect(docSectionOf({ section: "" })).toBeUndefined();
    expect(docSectionOf({ section: "   " })).toBeUndefined();
    expect(docSectionOf({ section: " 集成 " })).toBe("集成");
  });
});

describe(docSectionAnchor, () => {
  it("builds an id without whitespace", () => {
    expect(docSectionAnchor("Advanced Usage")).toBe(
      "docs-section-Advanced-Usage"
    );
    expect(docSectionAnchor(" 集成 ")).toBe("docs-section-集成");
    expect(docSectionAnchor("  Advanced \t\n Usage  ")).toBe(
      "docs-section-Advanced-Usage"
    );
    expect(docSectionAnchor("A\u3000B")).toBe("docs-section-A-B");
  });

  it("falls back to the default group for blank input", () => {
    expect(docSectionAnchor("")).toBe("docs-section-入门");
    expect(docSectionAnchor("   ")).toBe("docs-section-入门");
  });
});

describe(docsBySection, () => {
  it("groups blank sections under the default group", () => {
    const groups = docsBySection([
      { order: 1, section: "", slug: "blank", title: "空白分区" },
      { order: 2, slug: "omitted", title: "未写分区" },
    ]);

    expect(groups.map(([name]) => name)).toStrictEqual(["入门"]);
    expect(groups[0]?.[1].map((doc) => doc.slug)).toStrictEqual([
      "blank",
      "omitted",
    ]);
  });
});
