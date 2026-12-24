import Link from "next/link";

import { compactLink } from "@hataraku/components/compact-link";
import { Pager } from "@hataraku/components/pager";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { hasMicroImages, MicroEntry } from "#src/components/micro-entry.tsx";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import {
  absoluteUrl,
  excerptOf,
  SITE_FEED_TYPES,
  SITE_LOCALE,
  siteOrigin,
} from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The micro feed: short notes, code fragments, dialogues and music, newest first.
 *
 * The body is plain text from the database, so it renders in a `whitespace-pre-line` block rather
 * than through the MDX pipeline — a fragment keeps the line breaks its author typed.
 */

export const generateMetadata = async () => {
  const [metadata, latest] = await Promise.all([
    pageMetadata({
      description: "短句、代码片段、对话与音乐组成的碎片流。",
      path: "/notes",
      title: "微言",
    }),
    serverCall.content.micro.list({ page: 1, pageSize: 1 }),
  ]);

  const result = {
    ...metadata,
    alternates: {
      ...metadata.alternates,
      types: {
        ...SITE_FEED_TYPES,
        "application/rss+xml": "/notes/feed.xml",
      },
    },
  };

  return latest.total === 0
    ? { ...result, robots: { follow: true, index: false } }
    : result;
};

const PAGE_SIZE = 10;

const hrefFor = (page: number): string =>
  page <= 1 ? "/notes" : `/notes?page=${page}`;

interface PageProps {
  searchParams: Promise<{ page?: SearchParam }>;
}

const MicroPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage } = await searchParams;
  const page = readPage(rawPage);

  const [result, origin] = await Promise.all([
    serverCall.content.micro.list({
      page,
      pageSize: PAGE_SIZE,
    }),
    siteOrigin(),
  ]);

  const feedUrl = absoluteUrl(origin, "/notes");
  const preloadIndex = result.items.findIndex(hasMicroImages);

  const feedGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "短句、代码片段、对话与音乐组成的碎片流。",
        items: result.items.map((entry) => ({
          name: excerptOf(entry.content, 80),
          url: `${feedUrl}#${entry.slug}`,
        })),
        locale: SITE_LOCALE,
        origin,
        title: "微言",
        totalItems: result.total,
        url: feedUrl,
      }),
    ],
  };

  return (
    <ContentFrame>
      <JsonLd data={feedGraph} />
      <PageHeading
        aside={
          // eslint-disable-next-line next/no-html-link-for-pages -- a feed route is not a page
          <a
            className={`${compactLink} text-muted-foreground text-sm underline-offset-4 hover:underline`}
            href="/notes/feed.xml"
          >
            RSS 订阅
          </a>
        }
        description={`${result.total} 条碎片，按发布时间从新到旧排列。`}
        title="微言"
      />

      {result.items.length === 0 ? (
        <div className="surface-panel max-w-2xl p-6">
          <p className="text-muted-foreground w-full leading-relaxed">
            {result.total === 0 ? (
              <>
                还没有微言。短句、代码与图片发出来后，会按时间排在这里——先去{" "}
                <Link
                  className={`${compactLink} underline`}
                  href="/blog/archive"
                >
                  归档
                </Link>{" "}
                读篇文章，或者回到{" "}
                <Link className={`${compactLink} underline`} href="/">
                  首页
                </Link>
                。
              </>
            ) : (
              <>
                这一页没有碎片了。{" "}
                <Link className={`${compactLink} underline`} href="/notes">
                  回到第一页
                </Link>
                。
              </>
            )}
          </p>
        </div>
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
        hrefFor={hrefFor}
        label="微言分页"
        totalPages={result.totalPages}
      />
    </ContentFrame>
  );
};

export default MicroPage;
