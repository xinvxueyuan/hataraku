import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

const SCHEME = /^[a-z][a-z\d+.-]*:/iu;
const parser = unified().use(remarkParse).use(remarkGfm);

type MarkdownTree = ReturnType<typeof parser.parse>;

type MarkdownNode = MarkdownTree["children"][number];

type HtmlNode = Extract<MarkdownNode, { type: "html" }>;

type DefinitionNode = Extract<MarkdownNode, { type: "definition" }>;

type LinkNode = Extract<MarkdownNode, { type: "link" }>;

type ImageNode = Extract<MarkdownNode, { type: "image" }>;

interface Edit {
  end: number;
  start: number;
  text: string;
}

const resolveUrl = (value: string, baseUrl: string): string => {
  if (
    value === "" ||
    value.startsWith("#") ||
    value.startsWith("//") ||
    SCHEME.test(value)
  ) {
    return value;
  }

  try {
    return new URL(value, baseUrl).href;
  } catch {
    return value;
  }
};

const rewriteSrcSet = (value: string, baseUrl: string): string => {
  const candidates: string[] = [];
  let index = 0;

  while (index < value.length) {
    while (
      index < value.length &&
      (value[index] === "," || /\s/u.test(value.charAt(index)))
    ) {
      index += 1;
    }

    if (index >= value.length) {
      break;
    }

    const urlStart = index;

    while (index < value.length) {
      const char = value.charAt(index);

      if (/\s/u.test(char)) {
        break;
      }

      if (
        char === "," &&
        (index + 1 >= value.length || /\s/u.test(value.charAt(index + 1)))
      ) {
        break;
      }

      index += 1;
    }

    const rawUrl = value.slice(urlStart, index);
    let descriptor = "";

    if (index < value.length && /\s/u.test(value.charAt(index))) {
      const descriptorStart = index;

      while (index < value.length && value.charAt(index) !== ",") {
        index += 1;
      }

      descriptor = value.slice(descriptorStart, index).trim();
    }

    if (index < value.length && value.charAt(index) === ",") {
      index += 1;
    }

    candidates.push(
      descriptor === ""
        ? resolveUrl(rawUrl, baseUrl)
        : `${resolveUrl(rawUrl, baseUrl)} ${descriptor}`
    );
  }

  return candidates.join(", ");
};

const rewriteHtmlAttributes = (value: string, baseUrl: string): string =>
  value
    .replaceAll(
      /(?<prefix>\b(?:href|src|poster|action|cite|formaction|background)\s*=\s*)(?<quote>["'])(?<url>[^"']+)\k<quote>/giu,
      (_match, prefix: string, quote: string, url: string) =>
        `${prefix}${quote}${resolveUrl(url, baseUrl)}${quote}`
    )
    .replaceAll(
      /(?<prefix>\b(?:href|src|poster|action|cite|formaction|background)\s*=\s*)(?<url>[^\s"'=<>]+)/giu,
      (_match, prefix: string, url: string) =>
        `${prefix}${resolveUrl(url, baseUrl)}`
    )
    .replaceAll(
      /(?<prefix>\bsrcset\s*=\s*)(?<quote>["'])(?<value>[^"']+)\k<quote>/giu,
      (_match, prefix: string, quote: string, srcsetValue: string) =>
        `${prefix}${quote}${rewriteSrcSet(srcsetValue, baseUrl)}${quote}`
    )
    .replaceAll(
      /(?<prefix>\bsrcset\s*=\s*)(?<value>[^\s"'=<>]+)/giu,
      (_match, prefix: string, srcsetValue: string) =>
        `${prefix}${rewriteSrcSet(srcsetValue, baseUrl)}`
    );

const addUrlEdit = (
  edits: Edit[],
  markdown: string,
  start: number,
  end: number,
  url: string,
  pageUrl: string,
  marker: "](" | "]:",
  searchFrom = 0
): void => {
  const resolved = resolveUrl(url, pageUrl);

  if (resolved === url) {
    return;
  }

  const span = markdown.slice(start, end);
  const markerAt = span.indexOf(marker, searchFrom);

  if (markerAt === -1) {
    return;
  }

  let at = markerAt + marker.length;

  while (at < span.length && /\s/u.test(span.charAt(at))) {
    at += 1;
  }

  if (span.charAt(at) === "<") {
    const close = span.indexOf(">", at + 1);

    if (close !== -1) {
      edits.push({
        end: start + close,
        start: start + at + 1,
        text: resolved,
      });
    }

    return;
  }

  const endPattern = marker === "](" ? /[\s)]/u : /\s/u;
  let destinationEnd = at;

  while (
    destinationEnd < span.length &&
    !endPattern.test(span.charAt(destinationEnd))
  ) {
    destinationEnd += 1;
  }

  if (destinationEnd > at) {
    edits.push({
      end: start + destinationEnd,
      start: start + at,
      text: resolved,
    });
  }
};

const positionRange = (
  node: MarkdownNode
): { end: number; start: number } | null => {
  const { position } = node;

  if (position === undefined) {
    return null;
  }

  const { offset: start } = position.start;
  const { offset: end } = position.end;

  return start === undefined || end === undefined ? null : { end, start };
};

const collectHtmlEdit = (
  node: HtmlNode,
  pageUrl: string,
  edits: Edit[]
): void => {
  const range = positionRange(node);

  if (range === null) {
    return;
  }

  const rewritten = rewriteHtmlAttributes(node.value, pageUrl);

  if (rewritten !== node.value) {
    edits.push({ ...range, text: rewritten });
  }
};

const collectDefinitionEdit = (
  node: DefinitionNode,
  markdown: string,
  pageUrl: string,
  edits: Edit[]
): void => {
  const range = positionRange(node);

  if (range === null) {
    return;
  }

  addUrlEdit(edits, markdown, range.start, range.end, node.url, pageUrl, "]:");
};

const collectLinkEdit = (
  node: LinkNode | ImageNode,
  markdown: string,
  pageUrl: string,
  edits: Edit[]
): void => {
  const range = positionRange(node);

  if (range === null) {
    return;
  }

  const lastChild = node.type === "link" ? node.children.at(-1) : null;
  const childEnd = lastChild?.position?.end.offset;

  addUrlEdit(
    edits,
    markdown,
    range.start,
    range.end,
    node.url,
    pageUrl,
    "](",
    childEnd === undefined ? 0 : childEnd - range.start
  );
};

const collectEdits = (
  node: MarkdownNode,
  markdown: string,
  pageUrl: string,
  edits: Edit[]
): void => {
  if (node.type === "html") {
    collectHtmlEdit(node, pageUrl, edits);
  } else if (node.type === "definition") {
    collectDefinitionEdit(node, markdown, pageUrl, edits);
  } else if (node.type === "link" || node.type === "image") {
    collectLinkEdit(node, markdown, pageUrl, edits);
  }

  if ("children" in node) {
    for (const child of node.children) {
      collectEdits(child, markdown, pageUrl, edits);
    }
  }
};

/**
 * Resolves relative links, images and raw HTML URLs in a raw Markdown body against the page URL.
 *
 * The Markdown is parsed only to locate the URL-bearing nodes, then edits are applied to the
 * original source offsets so the snapshot stays Markdown instead of becoming HTML. Code blocks and
 * inline code are code nodes and are therefore never rewritten.
 */
export const absolutizeMarkdownUrls = (
  markdown: string,
  pageUrl: string
): string => {
  const edits: Edit[] = [];

  for (const child of parser.parse(markdown).children) {
    collectEdits(child, markdown, pageUrl, edits);
  }

  let result = markdown;

  for (const edit of edits.toSorted(
    (left, right) => right.start - left.start
  )) {
    result = `${result.slice(0, edit.start)}${edit.text}${result.slice(edit.end)}`;
  }

  return result;
};
