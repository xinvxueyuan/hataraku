import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { TableOfContents } from "@hataraku/components/table-of-contents";

import { ArticleTocMobile } from "#src/components/article-toc.tsx";
import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import type { BreadcrumbItem } from "#src/components/breadcrumbs.tsx";
import {
  docSectionAnchor,
  docSectionOf,
  orderedDocs,
} from "#src/components/docs-nav.ts";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { prepareBody } from "#src/lib/prepare-body.ts";
import { socialCardUrl } from "#src/lib/social-card.ts";
import {
  breadcrumbSchema,
  techArticleSchema,
} from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { findDoc, docs } from "#src/server/docs.ts";
import { renderMdxWithToc } from "#src/server/mdx.ts";

/**
 * A single doc. The body is markdown from the repository, rendered through the same `renderMdxWithToc`
 * pipeline that renders article bodies, so headings, tables, and code blocks behave identically in
 * both places.
 *
 * The table of contents comes from that same compilation: its headings carry the ids rehype-slug
 * assigned to the rendered elements, so the anchors cannot drift from the page.
 */

interface PageProps {
  params: Promise<{ slug: string }>;
}

const docDescription = (doc: { description?: string; title: string }): string =>
  doc.description ?? `夜行栈文档：${doc.title}`;

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

export const generateStaticParams = () =>
  docs.map((doc) => ({ slug: doc.slug }));

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { slug } = await params;
  const doc = findDoc(slug);

  return doc === undefined
    ? {
        robots: { follow: false, index: false },
        title: "文档不存在",
      }
    : await pageMetadata({
        description: docDescription(doc),
        keywords: doc.section === undefined ? undefined : [doc.section],
        path: `/docs/${doc.slug}`,
        title: doc.title,
      });
};

const DocPage = async ({ params }: PageProps) => {
  const { slug } = await params;
  const doc = findDoc(slug);

  if (doc === undefined) {
    notFound();
  }

  const { content, headings } = await renderMdxWithToc(
    prepareBody(doc.body, doc.title)
  );

  const ordered = orderedDocs(docs);
  const index = ordered.findIndex((entry) => entry.slug === doc.slug);
  const previous = index > 0 ? ordered[index - 1] : undefined;

  const next =
    index !== -1 && index < ordered.length - 1 ? ordered[index + 1] : undefined;

  const origin = await siteOrigin();
  const docUrl = absoluteUrl(origin, `/docs/${doc.slug}`);
  const description = docDescription(doc);
  const image = socialCardUrl(origin, { description, title: doc.title });
  const section = docSectionOf(doc);

  const breadcrumbs: readonly BreadcrumbItem[] = [
    { href: "/", label: "首页" },
    { href: "/docs", label: "文档" },
    ...(section === undefined ? [] : [{ label: section }]),
    { label: doc.title },
  ];

  const docGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      techArticleSchema({
        description,
        image,
        locale: SITE_LOCALE,
        origin,
        title: doc.title,
        updatedAt: doc.updatedAt,
        url: docUrl,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "文档", url: `${origin}/docs` },
          ...(section === undefined
            ? []
            : [
                {
                  name: section,
                  url: `${origin}/docs#${encodeURIComponent(docSectionAnchor(section))}`,
                },
              ]),
          { name: doc.title, url: docUrl },
        ],
      }),
    ],
  };

  return (
    <div className="flex gap-10 print:block">
      <JsonLd data={docGraph} />
      <div className="flex min-w-0 flex-1 flex-col gap-5 sm:gap-8">
        {headings.length === 0 ? null : (
          // The docs layout pins its mobile directory at 4rem; this control sits below that
          // 2.75rem button and its 0.5rem gap. Its panel top is therefore 10.5rem, dropping to
          // 7.25rem at lg once the docs mobile directory disappears.
          <ArticleTocMobile
            className="sticky top-[7.25rem] z-10 [--toc-panel-top:10.5rem] lg:top-16 lg:[--toc-panel-top:7.25rem] xl:hidden"
            headings={headings}
          />
        )}
        <Breadcrumbs items={breadcrumbs} />

        <article className="border-border bg-card text-card-foreground shadow-ba rounded-card flex flex-col gap-6 p-5 sm:p-8 print:border-0 print:p-0 print:shadow-none">
          <header className="flex flex-col gap-2">
            <h1 className="ba-section-title font-heading text-foreground text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
              <TitleTransition
                name={`doc-title-${encodeURIComponent(doc.slug)}`}
              >
                <span>{doc.title}</span>
              </TitleTransition>
            </h1>
            {doc.description === undefined ? null : (
              <p className="text-muted-foreground">{doc.description}</p>
            )}
            {doc.updatedAt === undefined ? null : (
              <p className="text-muted-foreground text-sm">
                最后更新于{" "}
                <time dateTime={doc.updatedAt}>
                  {dateFormatter.format(new Date(doc.updatedAt))}
                </time>
              </p>
            )}
          </header>

          <div
            className="prose prose-neutral dark:prose-invert max-w-none print:max-w-none [&_h2]:scroll-mt-44 lg:[&_h2]:scroll-mt-32 xl:[&_h2]:scroll-mt-20 [&_h3]:scroll-mt-44 lg:[&_h3]:scroll-mt-32 xl:[&_h3]:scroll-mt-20 [&_h4]:scroll-mt-44 lg:[&_h4]:scroll-mt-32 xl:[&_h4]:scroll-mt-20"
            data-slot="doc-body"
          >
            {content}
          </div>
        </article>

        {previous === undefined && next === undefined ? null : (
          <nav
            aria-label="上一篇与下一篇"
            className="border-border grid gap-3 border-t pt-6 text-sm sm:grid-cols-2 print:hidden"
          >
            {previous === undefined ? (
              <span />
            ) : (
              <Link
                className="ba-content-row flex flex-col gap-1 p-3"
                href={`/docs/${previous.slug}`}
                rel="prev"
              >
                <span className="text-muted-foreground text-xs">← 上一篇</span>
                <span className="font-medium">
                  <TitleTransition
                    name={`doc-title-${encodeURIComponent(previous.slug)}`}
                  >
                    <span>{previous.title}</span>
                  </TitleTransition>
                </span>
              </Link>
            )}
            {next === undefined ? null : (
              <Link
                className="ba-content-row flex flex-col gap-1 p-3 text-right sm:col-start-2"
                href={`/docs/${next.slug}`}
                rel="next"
              >
                <span className="text-muted-foreground text-xs">下一篇 →</span>
                <span className="font-medium">
                  <TitleTransition
                    name={`doc-title-${encodeURIComponent(next.slug)}`}
                  >
                    <span>{next.title}</span>
                  </TitleTransition>
                </span>
              </Link>
            )}
          </nav>
        )}
      </div>

      <div className="hidden w-48 shrink-0 xl:block xl:self-stretch print:hidden">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain pr-1">
          <TableOfContents headings={headings} />
        </div>
      </div>
    </div>
  );
};

export default DocPage;
