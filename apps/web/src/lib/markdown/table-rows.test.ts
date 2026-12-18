import { describe, expect, it } from "vite-plus/test";

import { rehypeTableRows } from "./table-rows.ts";

interface TreeNode {
  attributes?: unknown[];
  children?: TreeNode[];
  name?: string | null;
  type: string;
  value?: string;
}

const row = (label: string): TreeNode => ({
  attributes: [],
  children: [
    {
      attributes: [],
      children: [{ type: "text", value: label }],
      name: "td",
      type: "mdxJsxFlowElement",
    },
  ],
  name: "tr",
  type: "mdxJsxFlowElement",
});

const table = (children: TreeNode[]): TreeNode => ({
  attributes: [],
  children,
  name: "table",
  type: "mdxJsxFlowElement",
});

const run = (tree: TreeNode): TreeNode => {
  rehypeTableRows()(tree);

  return tree;
};

describe(rehypeTableRows, () => {
  it("wraps rows authored directly under the table", () => {
    const result = run({
      children: [table([row("one"), row("two")])],
      type: "root",
    });

    const [tableNode] = result.children ?? [];

    expect(tableNode?.name).toBe("ProseTable");
    expect(tableNode?.children?.map((child) => child.name)).toStrictEqual([
      "tbody",
    ]);
    expect(
      tableNode?.children?.[0]?.children?.map((child) => child.name)
    ).toStrictEqual(["tr", "tr"]);
  });

  it("leaves table sections emitted by Markdown untouched", () => {
    const head = {
      attributes: [],
      children: [row("head")],
      name: "thead",
      type: "mdxJsxFlowElement",
    } satisfies TreeNode;

    const body = {
      attributes: [],
      children: [row("body")],
      name: "tbody",
      type: "mdxJsxFlowElement",
    } satisfies TreeNode;

    const result = run({ children: [table([head, body])], type: "root" });
    const [tableNode] = result.children ?? [];

    expect(tableNode?.children?.[0]).toBe(head);
    expect(tableNode?.children?.[1]).toBe(body);
  });

  it("keeps a section beside a group of stray rows", () => {
    const head = {
      attributes: [],
      children: [row("head")],
      name: "thead",
      type: "mdxJsxFlowElement",
    } satisfies TreeNode;

    const result = run({
      children: [table([head, row("one"), row("two")])],
      type: "root",
    });

    const [tableNode] = result.children ?? [];

    expect(tableNode?.children?.map((child) => child.name)).toStrictEqual([
      "thead",
      "tbody",
    ]);
    expect(tableNode?.children?.[1]?.children).toHaveLength(2);
  });
});
