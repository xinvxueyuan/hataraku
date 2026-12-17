import { describe, expect, it } from "vite-plus/test";

import { collectHeadings } from "#src/lib/markdown/headings.ts";
import type { TocHeading } from "#src/lib/markdown/headings.ts";

const heading = (
  tagName: string,
  text: string,
  properties: { id?: string; role?: string | string[] } = {}
) => ({
  children: [{ type: "text", value: text }],
  properties,
  tagName,
  type: "element",
});

describe(collectHeadings, () => {
  it("keeps presentational heading samples out of the table of contents", () => {
    const headings: TocHeading[] = [];

    collectHeadings(headings)()({
      children: [
        heading("h2", "第一节", { id: "first" }),
        heading("h2", "示例 H2", { id: "sample-h2", role: "presentation" }),
        heading("h6", "示例 H6", { id: "sample-h6", role: "presentation" }),
        heading("h3", "二级小节", { id: "second", role: ["none"] }),
        heading("h4", "不进目录的标题", { id: "third" }),
        {
          children: [
            heading("h2", "引用里的示例标题", { id: "quoted-heading" }),
          ],
          tagName: "blockquote",
          type: "element",
        },
      ],
      type: "root",
    });

    expect(headings).toStrictEqual([{ depth: 2, id: "first", text: "第一节" }]);
  });
});
