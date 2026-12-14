import "server-only";
import type { Nodes } from "hast";
import { sanitize } from "hast-util-sanitize";
import { toHtml } from "hast-util-to-html";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

import { assertSafeMdx } from "@hataraku/api/mdx-guard";

import { admonitionsAsBlockquotes } from "#src/lib/markdown/admonitions.ts";

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw);

const CACHE_LIMIT = 64;
const cache = new Map<string, string>();
const ABSOLUTE_URL = /^[a-z][a-z\d+.-]*:/iu;

const store = (key: string, value: string): void => {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;

    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }

  cache.set(key, value);
};

const absolute = (url: string, baseUrl: string): string => {
  if (url.startsWith("#") || url.startsWith("//") || ABSOLUTE_URL.test(url)) {
    return url;
  }

  try {
    return new URL(url, baseUrl).href;
  } catch {
    return url;
  }
};

const absolutize = (node: Nodes, baseUrl: string): void => {
  if (node.type === "element") {
    for (const key of ["href", "src"] as const) {
      const value = node.properties[key];

      if (value !== undefined && !Array.isArray(value)) {
        node.properties[key] = absolute(value, baseUrl);
      }
    }
  }

  if ("children" in node) {
    for (const child of node.children) {
      absolutize(child, baseUrl);
    }
  }
};

/**
 * Render an article body to static HTML for the XML feeds.
 *
 * Bodies use Markdown plus the `:::` admonition blocks; the same scan turns those into blockquotes
 * and remark/rehype renders GFM. Raw HTML is parsed before the GitHub sanitize schema; relative
 * links and images resolve against the article URL. One unrenderable body is cached as empty so
 * the rest of the feed still ships and the failure is logged once.
 */
export const renderFeedHtml = async (
  source: string,
  baseUrl: string
): Promise<string> => {
  const key = `${baseUrl}\n${source}`;
  const cached = cache.get(key);

  if (cached !== undefined) {
    return cached;
  }

  try {
    assertSafeMdx(source);

    const tree = await processor.run(
      processor.parse(admonitionsAsBlockquotes(source))
    );

    const clean = sanitize(tree);

    absolutize(clean, baseUrl);

    const html = toHtml(clean);

    store(key, html);

    return html;
  } catch (error) {
    console.error("feed body render failed", error);
    store(key, "");

    return "";
  }
};
