#!/usr/bin/env node
/**
 * Docs MDX guardrail.
 *
 * Velite collects `apps/web/content/docs` as data, but `renderMdxWithToc` compiles each body as
 * MDX at request time. A syntax error therefore ships: the page can return a 200 shell with no
 * article, as a bare `<http://...>` autolink did. Compile every doc here with the same parser and
 * the remark plugin that affects parsing, so CI fails before a release.
 *
 * The app expands admonitions and adds rehype plugins at render time; neither changes MDX syntax,
 * so this check does not need to reproduce them.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";

const docsDirectory = path.join(process.cwd(), "apps/web/content/docs");

const files = readdirSync(docsDirectory)
  .filter((name) => name.endsWith(".md") || name.endsWith(".mdx"))
  .toSorted();

const results = await Promise.all(
  files.map(async (file) => {
    const source = readFileSync(path.join(docsDirectory, file), "utf-8");

    try {
      await compile(source, { remarkPlugins: [remarkGfm] });

      return null;
    } catch (error) {
      return `${file}:\n${error instanceof Error ? error.message : String(error)}`;
    }
  })
);

const failures = results.filter((failure) => failure !== null);

if (failures.length > 0) {
  for (const failure of failures) {
    console.error(`\n${failure}`);
  }

  process.exitCode = 1;
} else {
  console.log(`docs MDX: ${files.length} files compile`);
}
