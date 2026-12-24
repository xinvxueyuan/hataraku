import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";

import { focusRing } from "@hataraku/components/focus-ring";
import { Pager } from "@hataraku/components/pager";

import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import { ContentFrame } from "#src/components/content-frame.tsx";
import { notesTagPath } from "#src/components/content-path.ts";
import { hasMicroImages, MicroEntry } from "#src/components/micro-entry.tsx";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import {
  absoluteUrl,
  excerptOf,
  SITE_LOCALE,
  siteOrigin,
} from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import {
  breadcrumbSchema,
  collectionPageSchema,
} from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { decodeSegment } from "#src/lib/url-segment.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * One micro tag and its posts.
 *
 * Micro tags are a JSON array on each note rather than rows in the post taxonomy, so the article
 * tag index cannot answer them. This route keeps the link a note prints on the same side of the
 * site: `/notes/tag/<tag>` always resolves to the notes that carry it.
 */

const PAGE_SIZE = 10;

const loadTag = cache(async (tag: string, page: number) => ({
  result: await serverCall.content.micro.list({
    page,
    pageSize: PAGE_SIZE,
    tag,
  }),
  tag,
}));

interface PageProps {
  params: Promise<{ tag: string }>;
  searchParams: Promise<{ page?: SearchParam }>;
}

const tagHref = (tag: string, page: number): string => {
  const path = notesTagPath(tag);

  return page <= 1 ? path : `${path}?page=${page}`;
};

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { tag: rawTag } = await params;
  const tag = decodeSegment(rawTag);

  const result = await serverCall.content.micro.list({
    page: 1,
    pageSize: 1,
    tag,
  });

  return await pageMetadata({
    description: `微言中带有 #${tag} 的碎片，按发布时间从新到旧排列。`,
    path: tagHref(tag, 1),
    robots: result.total === 0 ? { follow: false, index: false } : undefined,
    title: `标签：${tag}`,
  });
};

const MicroTagPage = async ({ params, searchParams }: PageProps) => {
  const [{ tag: rawTag }, { page: rawPage }] = await Promise.all([
    params,
    searchParams,
  ]);

  const tag = decodeSegment(rawTag);
  const pageNumber = readPage(rawPage);

  const [{ result }, origin] = await Promise.all([
    loadTag(tag, pageNumber),
    siteOrigin(),
  ]);

  const feedUrl = absoluteUrl(origin, tagHref(tag, 1));
  const preloadIndex = result.items.findIndex(hasMicroImages);

  const feedGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: `微言中带有 #${tag} 的碎片。`,
        items: result.items.map((entry) => ({
          name: excerptOf(entry.content, 80),
          url: `${feedUrl}#${entry.slug}`,
        })),
        locale: SITE_LOCALE,
        origin,
        title: `标签：${tag}`,
        totalItems: result.total,
        url: feedUrl,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "微言", url: `${origin}/notes` },
          { name: `标签：${tag}`, url: feedUrl },
        ],
      }),
    ],
  };

  return (
    <ContentFrame>
      <JsonLd data={feedGraph} />
      <Breadcrumbs
        items={[
          { href: "/", label: "首页" },
          { href: "/notes", label: "微言" },
          { label: `标签：${tag}` },
        ]}
      />
      <PageHeading
        description={`微言中带有 #${tag} 的碎片，共 ${result.total} 条。`}
        title={`标签：${tag}`}
      />

      {result.items.length === 0 ? (
        <p className="text-muted-foreground surface-panel max-w-2xl p-6 leading-relaxed">
          {result.total > 0 && pageNumber > 1 ? (
            <>
              这一页没有微言了。{" "}
              <Link
                className={`${focusRing} underline`}
                href={notesTagPath(tag)}
              >
                回到第一页
              </Link>
              。
            </>
          ) : (
            <>
              这个标签下还没有微言。{" "}
              <Link className={`${focusRing} underline`} href="/notes">
                回到微言
              </Link>
              ，或者去{" "}
              <Link className={`${focusRing} underline`} href="/blog/taxonomy">
                分类与标签
              </Link>{" "}
              看看文章。
            </>
          )}
        </p>
      ) : (
        <ol className="flex flex-col gap-3" data-slot="micro-list">
          {result.items.map((entry, index) => (
            <li key={entry.id}>
              <MicroEntry entry={entry} preload={index === preloadIndex} />
            </li>
          ))}
        </ol>
      )}

      <Pager
        currentPage={result.page}
        hrefFor={(page) => tagHref(tag, page)}
        label="微言标签分页"
        totalPages={result.totalPages}
      />
    </ContentFrame>
  );
};

export default MicroTagPage;
