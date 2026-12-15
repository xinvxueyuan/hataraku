import type { Root, RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

/**
 * Markdown to running text for the search index.
 *
 * The index stores what a reader can see, not the source: headings, emphasis, link URLs, table
 * pipes, fences and horizontal rules are presentation. Parsing the AST instead of applying regexes
 * keeps code spans and fenced blocks verbatim, including multi-backtick spans and dunder names,
 * and turns emphasis that wraps a code span into its visible text.
 *
 * This is intentionally not a renderer. It keeps link labels, image alt text, code text and raw
 * HTML that the renderer would show as text.
 */

const processor = unified().use(remarkParse).use(remarkGfm);

const INLINE_CONTAINERS = new Set([
  "delete",
  "emphasis",
  "heading",
  "link",
  "linkReference",
  "paragraph",
  "strong",
  "tableCell",
]);

const textOf = (node: Root | RootContent): string => {
  if (node.type === "break" || node.type === "thematicBreak") {
    return " ";
  }

  if (node.type === "html") {
    return /^<!--[\s\S]*-->/u.test(node.value.trim()) ? "" : node.value;
  }

  if (
    node.type === "code" ||
    node.type === "inlineCode" ||
    node.type === "text"
  ) {
    return node.value;
  }

  if (node.type === "definition") {
    return "";
  }

  if (node.type === "image" || node.type === "imageReference") {
    return node.alt ?? "";
  }

  if (!("children" in node)) {
    return "";
  }

  return node.children
    .map((child) => textOf(child))
    .join(INLINE_CONTAINERS.has(node.type) ? "" : " ");
};

export const markdownToPlainText = (markdown: string): string => {
  const tree: Root = processor.parse(markdown);

  return textOf(tree).replaceAll(/\s+/gu, " ").trim();
};
