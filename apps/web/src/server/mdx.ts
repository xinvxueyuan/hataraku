import "server-only";
import { compileMDX } from "next-mdx-remote/rsc";
import { createElement } from "react";
import type { ComponentPropsWithoutRef, ReactElement } from "react";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import { rehypePrettyCode } from "rehype-pretty-code";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

import { assertSafeMdx } from "@hataraku/api/mdx-guard";
import { Admonition } from "@hataraku/components/admonition";
import { CodeBlock } from "@hataraku/components/code-block";

import { expandAdmonitions } from "#src/lib/markdown/admonitions.ts";
import { collectHeadings } from "#src/lib/markdown/headings.ts";
import type { TocHeading } from "#src/lib/markdown/headings.ts";
import { lazyArticleImages } from "#src/lib/markdown/lazy-images.ts";
import { rehypeTableRows } from "#src/lib/markdown/table-rows.ts";

/**
 * Renders an article body stored in Postgres as MDX.
 *
 * MDX is not Markdown: it compiles JSX and import/export statements. The body text is written
 * through the admin UI, so it is data an attacker controls the moment an admin session is taken
 * over, and compiling it unchecked would let that attacker run code on the server. Two boundaries
 * keep that from happening:
 *
 * 1. `assertSafeMdx` rejects module syntax and the usual dynamic-evaluation escapes before the
 *    source reaches the compiler. It is a deny-list, so it is a second line of defence rather than
 *    the guarantee.
 * 2. The compiler receives an explicit component map. In MDX a lowercase tag is an intrinsic HTML
 *    element and a capitalised tag is resolved against the components in scope, so an unknown
 *    component is a compile error rather than a call into arbitrary code. Because the map holds
 *    nothing that evaluates a string, a body has no reachable path to execution. This is the
 *    guarantee.
 */

/**
 * Components an article body may use. Lowercase tags are HTML, so only components that need to be
 * React belong here. A component added later must render props only and never evaluate a string, or
 * it reopens the boundary this map exists to hold.
 *
 * `Admonition` is the target of the `:::note` family and renders only its type, title, and
 * children. `pre` wraps a highlighted code block so it can offer copy-to-clipboard; it renders the
 * element it is given and never interprets its text.
 *
 * The compiler runs with expressions blocked, so a component here takes its data from children or
 * string attributes, never from an expression.
 */
const ProseTable = (props: ComponentPropsWithoutRef<"table">) =>
  createElement(
    "div",
    {
      "aria-label": "表格，可横向滚动",
      className: "my-8 overflow-x-auto focus-visible:outline-ring",
      // A group, not a region: several tables in one article would otherwise repeat the same
      // landmark name, which makes the document outline ambiguous.
      role: "group",
      tabIndex: 0,
    },
    createElement("table", { ...props, className: "my-0" })
  );

/**
 * Task-list checkboxes are rendered by GFM as bare disabled inputs, so they have no accessible
 * name of their own. The state is the content; give every one the same stable label.
 */
const ProseInput = (props: ComponentPropsWithoutRef<"input">) =>
  props.type === "checkbox"
    ? createElement("input", {
        ...props,
        "aria-label": props["aria-label"] ?? "任务状态",
      })
    : createElement("input", props);

const ALLOWED_COMPONENTS = {
  Admonition,
  ProseTable,
  input: ProseInput,
  pre: CodeBlock,
  table: ProseTable,
};

/** Shiki themes that follow the light and dark token sets in the UI package. */
const SHIKI_THEMES = {
  dark: "github-dark-high-contrast",
  light: "github-light-high-contrast",
};

const CACHE_LIMIT = 64;

interface RenderedBody {
  content: ReactElement;
  headings: TocHeading[];
}

const cache = new Map<string, RenderedBody>();

/**
 * Compiles a body to React elements plus the headings it rendered, caching by source text.
 *
 * Compilation is pure for a given source, so the key is the source alone. It is a plain Map rather
 * than `unstable_cache` because the body still travels over the API on every request; this only
 * avoids recompiling the same article within one server process.
 */
export const renderMdxWithToc = async (
  source: string
): Promise<RenderedBody> => {
  const cached = cache.get(source);

  if (cached !== undefined) {
    return cached;
  }

  // The directive syntax is expanded first so a body without one reaches the compiler unchanged.
  const expanded = expandAdmonitions(source);
  assertSafeMdx(expanded);

  const headings: TocHeading[] = [];

  const { content } = await compileMDX({
    components: ALLOWED_COMPONENTS,
    options: {
      mdxOptions: {
        rehypePlugins: [
          [
            rehypePrettyCode,
            { defaultLang: "text", keepBackground: false, theme: SHIKI_THEMES },
          ],
          lazyArticleImages,
          rehypeTableRows,
          rehypeSlug,
          [rehypeAutolinkHeadings, { behavior: "wrap" }],
          // After the slug plugin, so the collected ids are exactly the rendered ones.
          collectHeadings(headings),
        ],
        remarkPlugins: [remarkGfm],
      },
    },
    source: expanded,
  });

  const rendered = { content, headings };

  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next();

    if (oldest.done !== true) {
      cache.delete(oldest.value);
    }
  }

  cache.set(source, rendered);

  return rendered;
};
