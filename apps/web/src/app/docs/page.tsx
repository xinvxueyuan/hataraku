import type { Metadata } from "next";
import Link from "next/link";

import { docsBySection } from "#src/components/docs-nav.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { docs } from "#src/server/docs.ts";

/**
 * Docs index. The list comes from Velite, which reads the markdown files under `content/docs` at
 * build time; the bodies are rendered by the same MDX pipeline the database-backed articles use.
 * This page is part of the docs lifecycle: it never reads a database.
 */

export const metadata: Metadata = {
  description: "站点的实现文档。",
  title: "文档",
};

const DocsPage = () => {
  const groups = docsBySection(docs);

  return (
    <div className="flex flex-col gap-8">
      <PageHeading
        description="站点的实现说明，随仓库一起演进；新增一篇只需要加一个 markdown 文件。"
        title="文档"
      />

      <div className="flex flex-col gap-8" data-slot="docs-list">
        {groups.map(([section, items]) => (
          <section className="flex flex-col gap-3" key={section}>
            <h2 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              {section}
            </h2>
            <ul>
              {items.map((doc) => (
                <li className="border-t" key={doc.slug}>
                  <Link
                    className="group grid gap-2 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:items-baseline sm:gap-8"
                    href={`/docs/${doc.slug}`}
                  >
                    <span className="font-heading group-hover:text-primary text-xl font-semibold tracking-tight">
                      {doc.title}
                    </span>
                    {doc.description === undefined ? null : (
                      <span className="text-muted-foreground text-sm leading-relaxed">
                        {doc.description}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
};

export default DocsPage;
