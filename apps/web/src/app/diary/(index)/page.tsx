import Link from "next/link";

import { compactLink } from "@hataraku/components/compact-link";
import { Pager } from "@hataraku/components/pager";
import { Badge } from "@hataraku/ui/components/badge";

import { baFocusRing } from "#src/components/ba-focus.ts";
import { ContentFrame } from "#src/components/content-frame.tsx";
import {
  DiaryImages,
  diaryImageSources,
} from "#src/components/diary-images.tsx";
import { formatDisplayDate } from "#src/components/display-date.ts";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import {
  absoluteUrl,
  SITE_FEED_TYPES,
  SITE_LOCALE,
  siteOrigin,
} from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { readPage, readQuery } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The diary: dated entries with the day's mood, weather and place.
 *
 * Entries are short enough to read in one pass, so the page renders the whole archive rather than
 * sending a reader to a detail page for every day.
 */

export const generateMetadata = async () => {
  const [metadata, latest] = await Promise.all([
    pageMetadata({
      description: "按日期记录的生活片段、心情、天气与地点。",
      path: "/diary",
      title: "日记",
    }),
    serverCall.media.diary.list({ page: 1, pageSize: 1 }),
  ]);

  const result = {
    ...metadata,
    alternates: {
      ...metadata.alternates,
      types: {
        ...SITE_FEED_TYPES,
        "application/rss+xml": "/diary/feed.xml",
      },
    },
  };

  return latest.total === 0
    ? { ...result, robots: { follow: true, index: false } }
    : result;
};

const PAGE_SIZE = 20;

interface PageProps {
  searchParams: Promise<{ page?: SearchParam; tag?: SearchParam }>;
}

type DiaryEntry = Awaited<
  ReturnType<typeof serverCall.media.diary.list>
>["items"][number];

const dateValue = (entry: DiaryEntry): Date | string =>
  entry.date ?? entry.publishedAt ?? entry.createdAt;

const displayDate = (entry: DiaryEntry): string =>
  formatDisplayDate(dateValue(entry)) ?? "";

const machineDate = (entry: DiaryEntry): string =>
  entry.date ?? (entry.publishedAt ?? entry.createdAt).toISOString();

const DiaryPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage, tag: rawTag } = await searchParams;
  const page = readPage(rawPage);
  const filterTag = readQuery(rawTag);

  const [entries, origin] = await Promise.all([
    serverCall.media.diary.list({
      page,
      pageSize: PAGE_SIZE,
      tag: filterTag === "" ? undefined : filterTag,
    }),
    siteOrigin(),
  ]);

  const url = absoluteUrl(origin, "/diary");

  const preloadIndex = entries.items.findIndex(
    (entry) => diaryImageSources(entry).length > 0
  );

  const hrefFor = (target: number): string => {
    const params = new URLSearchParams();

    if (filterTag !== "") {
      params.set("tag", filterTag);
    }

    if (target > 1) {
      params.set("page", String(target));
    }

    const query = params.toString();

    return query === "" ? "/diary" : `/diary?${query}`;
  };

  const graph: JsonLdDocument | null =
    filterTag === ""
      ? {
          "@context": "https://schema.org",
          "@graph": [
            collectionPageSchema({
              description: "按日期记录的生活片段、心情、天气与地点。",
              items: entries.items.map((entry) => ({
                name: entry.title ?? `日记 ${displayDate(entry)}`,
                url: absoluteUrl(origin, `/diary/${entry.slug}`),
              })),
              locale: SITE_LOCALE,
              origin,
              title: "日记",
              totalItems: entries.total,
              url,
            }),
          ],
        }
      : null;

  const outOfRange = entries.total > 0 && page > 1;

  return (
    <div data-slot="diary-page">
      {graph === null ? null : <JsonLd data={graph} />}
      <ContentFrame>
        <PageHeading
          aside={
            // eslint-disable-next-line next/no-html-link-for-pages -- a feed route is not a page
            <a
              className={`${compactLink} text-muted-foreground text-sm underline-offset-4 hover:underline`}
              href="/diary/feed.xml"
            >
              RSS 订阅
            </a>
          }
          description={
            filterTag === ""
              ? `${entries.total} 篇日记，按日期从新到旧排列。`
              : `“${filterTag}”标签下共 ${entries.total} 篇日记。`
          }
          title="日记"
        />

        {filterTag === "" ? null : (
          <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="secondary">{filterTag}</Badge>
            <Link
              className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
              href="/diary"
            >
              查看全部日记
            </Link>
          </p>
        )}

        {entries.items.length === 0 ? (
          <p className="text-muted-foreground ba-card max-w-2xl p-6 leading-relaxed">
            {outOfRange ? (
              <>
                这一页没有日记了。{" "}
                {/* eslint-disable-next-line next/no-html-link-for-pages -- a filtered query URL is not a typed route */}
                <a
                  className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
                  href={hrefFor(1)}
                >
                  回到第一页
                </a>
                。
              </>
            ) : null}
            {!outOfRange && filterTag === "" ? (
              <>
                还没有日记。生活里值得记下的一天，之后会出现在这里——先去{" "}
                <Link
                  className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
                  href="/notes"
                >
                  微言
                </Link>{" "}
                看看最近的碎片。
              </>
            ) : null}
            {!outOfRange && filterTag !== "" ? (
              <>
                标签「{filterTag}」下还没有日记。{" "}
                <Link
                  className={`${baFocusRing} hover:text-ring rounded-sm underline underline-offset-4`}
                  href="/diary"
                >
                  查看全部日记
                </Link>
                。
              </>
            ) : null}
          </p>
        ) : (
          <ol className="flex flex-col gap-3" data-slot="diary-list">
            {entries.items.map((entry, index) => (
              <li
                className="ba-content-row relative flex scroll-mt-24 flex-col gap-3 p-5"
                id={`diary-${entry.slug}`}
                key={entry.id}
              >
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <Link
                    className={`${baFocusRing} text-muted-foreground hover:text-ring rounded-sm font-mono text-xs hover:underline`}
                    href={`/diary/${entry.slug}`}
                  >
                    <time dateTime={machineDate(entry)}>
                      {displayDate(entry)}
                    </time>
                  </Link>
                  {entry.title === null ? null : (
                    <h2 className="font-heading text-xl font-bold tracking-tight">
                      <Link
                        className={`${baFocusRing} hover:text-ring rounded-sm`}
                        href={`/diary/${entry.slug}`}
                      >
                        <TitleTransition name={`diary-title-${entry.id}`}>
                          <span>{entry.title}</span>
                        </TitleTransition>
                      </Link>
                    </h2>
                  )}
                  {[
                    { label: "心情", value: entry.mood },
                    { label: "天气", value: entry.weather },
                    { label: "地点", value: entry.location },
                  ].flatMap((part) =>
                    part.value === null
                      ? []
                      : [
                          <span
                            className="text-muted-foreground text-xs"
                            key={part.label}
                          >
                            {part.value}
                          </span>,
                        ]
                  )}
                </div>

                <p className="max-w-3xl leading-relaxed whitespace-pre-line">
                  {entry.content}
                </p>

                {entry.tags.length === 0 ? null : (
                  <ul className="flex flex-wrap gap-1">
                    {entry.tags.map((entryTag) => (
                      <li key={entryTag}>
                        <Link
                          className={compactLink}
                          href={`/diary?tag=${encodeURIComponent(entryTag)}`}
                        >
                          <Badge variant="secondary">{entryTag}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}

                <DiaryImages
                  images={diaryImageSources(entry)}
                  preloadFirst={index === preloadIndex}
                  title={entry.title ?? "日记"}
                />
              </li>
            ))}
          </ol>
        )}

        <Pager
          currentPage={entries.page}
          hrefFor={hrefFor}
          label="日记分页"
          totalPages={entries.totalPages}
        />
      </ContentFrame>
    </div>
  );
};

export default DiaryPage;
