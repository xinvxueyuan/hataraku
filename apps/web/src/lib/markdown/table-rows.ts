/**
 * The part of the rehype/MDX tree this walk changes. Raw HTML and author-written JSX tables
 * arrive as MDX JSX nodes; Markdown tables arrive as HAST elements with their own sections.
 */
interface TreeNode {
  attributes?: unknown[];
  children?: TreeNode[];
  name?: string | null;
  type: string;
}

const isElement = (node: TreeNode, name: string): boolean =>
  node.type === "mdxJsxFlowElement" && node.name === name;

/**
 * Groups rows that sit directly under a table into a `<tbody>`.
 *
 * A browser's HTML parser inserts an implicit `<tbody>` around stray `<tr>` rows, while React's
 * client tree keeps them directly under `<table>`, so hydration diverges. Wrapping stray rows
 * before render gives both trees the same shape; existing table sections pass through unchanged.
 */
const wrapRows = (children: readonly TreeNode[]): TreeNode[] => {
  const result: TreeNode[] = [];
  let rows: TreeNode[] = [];

  const flush = () => {
    if (rows.length === 0) {
      return;
    }

    result.push({
      attributes: [],
      children: rows,
      name: "tbody",
      type: "mdxJsxFlowElement",
    });
    rows = [];
  };

  for (const child of children) {
    if (isElement(child, "tr")) {
      rows.push(child);
    } else {
      flush();
      result.push(child);
    }
  }

  flush();

  return result;
};

const walk = (node: TreeNode): void => {
  if (isElement(node, "table")) {
    if (node.children !== undefined) {
      node.children = wrapRows(node.children);
    }

    node.name = "ProseTable";
  }

  for (const child of node.children ?? []) {
    walk(child);
  }
};

/**
 * Gives every MDX `<table>` explicit `<tbody>` rows at the rendered tree, which covers raw HTML
 * and author-written JSX tables alike. Routing those tables through `ProseTable` also gives them
 * the same scroll container and accessible grouping as Markdown tables.
 */
export const rehypeTableRows = () => (tree: TreeNode) => {
  for (const child of tree.children ?? []) {
    walk(child);
  }
};
