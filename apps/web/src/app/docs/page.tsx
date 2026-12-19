import Link from "next/link";

import {
  docSectionAnchor,
  docsBySection,
  orderedDocs,
} from "#src/components/docs-nav.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { docs } from "#src/server/docs.ts";

/**
 * Docs index. The list comes from Velite, which reads the markdown files under `content/docs` at
 * build time; the bodies are rendered by the same MDX pipeline the database-backed articles use.
 * This page is part of the docs lifecycle: it never reads a database.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "站点的实现文档。",
    path: "/docs",
    title: "文档",
  });

  return metadata;
};

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const DocsPage = async () => {
  const groups = docsBySection(docs);
  const origin = await siteOrigin();
  const listUrl = absoluteUrl(origin, "/docs");

  const docList: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "站点的实现文档。",
        items: orderedDocs(docs).map((doc) => ({
          name: doc.title,
          url: absoluteUrl(origin, `/docs/${doc.slug}`),
        })),
        locale: SITE_LOCALE,
        origin,
        title: "文档",
        url: listUrl,
      }),
    ],
  };

  return (
    <div className="flex flex-col gap-8">
      <JsonLd data={docList} />
      <PageHeading
        description="站点的实现说明，随仓库一起演进；新增一篇只需要加一个 markdown 文件。"
        title="文档"
      />

      <div className="flex flex-col gap-8" data-slot="docs-list">
        {groups.map(([section, items]) => (
          <section
            className="flex scroll-mt-32 flex-col gap-3 lg:scroll-mt-20"
            id={docSectionAnchor(section)}
            key={section}
          >
            <h2 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
              {section}
            </h2>
            <ul className="flex flex-col gap-3">
              {items.map((doc) => (
                <li key={doc.slug}>
                  <Link
                    className="ba-content-row group grid gap-2 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:items-baseline sm:gap-8"
                    href={`/docs/${doc.slug}`}
                  >
                    <span className="font-heading group-hover:text-ring text-xl font-bold tracking-tight">
                      <TitleTransition
                        name={`doc-title-${encodeURIComponent(doc.slug)}`}
                      >
                        <span>{doc.title}</span>
                      </TitleTransition>
                    </span>
                    <span className="flex flex-col gap-1">
                      {doc.description === undefined ? null : (
                        <span className="text-muted-foreground text-sm leading-relaxed">
                          {doc.description}
                        </span>
                      )}
                      {doc.updatedAt === undefined ? null : (
                        <time
                          className="text-muted-foreground text-xs"
                          dateTime={doc.updatedAt}
                        >
                          更新于 {dateFormatter.format(new Date(doc.updatedAt))}
                        </time>
                      )}
                    </span>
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
