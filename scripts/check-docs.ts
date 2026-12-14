/**
 * Docs MDX guardrail.
 *
 * Velite collects `apps/web/content/docs` as data, but `renderMdxWithToc` compiles each body as
 * MDX at request time. A syntax error therefore ships: the page can return a 200 shell with no
 * article, as a bare `<http://...>` autolink did. Compile every doc here through the renderer's
 * safety check and admonition expansion, with the parser and remark plugin that affect parsing,
 * so CI fails before a release.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";

import { assertSafeMdx } from "@hataraku/api/mdx-guard";

import { expandAdmonitions } from "../apps/web/src/lib/markdown/admonitions.ts";

const docsDirectory = path.join(process.cwd(), "apps/web/content/docs");
const FRONTMATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/u;

const files = readdirSync(docsDirectory, {
  recursive: true,
  withFileTypes: true,
})
  .filter((entry) => entry.isFile() && /\.mdx?$/u.test(entry.name))
  .map((entry) =>
    path.relative(docsDirectory, path.join(entry.parentPath, entry.name))
  )
  .filter((file) => file !== "README.md")
  .toSorted();

const results = await Promise.all(
  files.map(async (file) => {
    try {
      const source = readFileSync(path.join(docsDirectory, file), "utf-8");
      const expanded = expandAdmonitions(source.replace(FRONTMATTER, ""));

      assertSafeMdx(expanded);
      await compile(expanded, { remarkPlugins: [remarkGfm] });

      return null;
    } catch (error) {
      return `${file}:\n${error instanceof Error ? error.message : String(error)}`;
    }
  })
);

const failures = results.filter((failure) => failure !== null);

if (files.length === 0) {
  console.error("docs MDX: no docs found under apps/web/content/docs");
  process.exitCode = 1;
} else if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`\n${failure}`);
  }

  process.exitCode = 1;
} else {
  console.log(`docs MDX: ${files.length} files compile`);
}
