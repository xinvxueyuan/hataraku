import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { compactLink } from "@hataraku/components/compact-link";
import { Badge } from "@hataraku/ui/components/badge";

import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import { ContentFrame } from "#src/components/content-frame.tsx";
import {
  DiaryImages,
  diaryImageSources,
} from "#src/components/diary-images.tsx";
import { formatDisplayDate } from "#src/components/display-date.ts";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { ShareActions } from "#src/components/share-actions.tsx";
import {
  absoluteUrl,
  excerptOf,
  SITE_LOCALE,
  siteOrigin,
} from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { isMissingContent } from "#src/lib/content-lookup.ts";
import { socialCardUrl } from "#src/lib/social-card.ts";
import { articleSchema, breadcrumbSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { decodeSegment } from "#src/lib/url-segment.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * One diary entry.
 *
 * The archive paginates, so an anchor alone is not a stable address for an older day. This route is
 * what search, the RSS feed and the portal link to; the archive keeps its anchors for in-page
 * reading, but every entry now has its own canonical URL.
 */

interface PageProps {
  params: Promise<{ segment: string }>;
}

const loadEntryOrNull = cache(async (slug: string) => {
  try {
    return await serverCall.media.diary.bySlug({ slug });
  } catch (error) {
    if (isMissingContent(error)) {
      return null;
    }

    throw error;
  }
});

const loadEntry = async (slug: string) => {
  const entry = await loadEntryOrNull(slug);

  if (entry === null) {
    notFound();
  }

  return entry;
};

const titleOf = (entry: { content: string; title: string | null }): string =>
  entry.title ?? excerptOf(entry.content, 60);

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { segment } = await params;
  const entry = await loadEntryOrNull(decodeSegment(segment));

  if (entry === null) {
    return { robots: { follow: false, index: false }, title: "日记不存在" };
  }

  return await pageMetadata({
    description: excerptOf(entry.content, 160),
    path: `/diary/${entry.slug}`,
    title: titleOf(entry),
  });
};

const DiaryEntryPage = async ({ params }: PageProps) => {
  const { segment } = await params;

  const [entry, origin] = await Promise.all([
    loadEntry(decodeSegment(segment)),
    siteOrigin(),
  ]);

  const summary = excerptOf(entry.content, 60);
  const title = entry.title ?? summary;

  const date = formatDisplayDate(
    entry.date ?? entry.publishedAt ?? entry.createdAt
  );

  const dateTime =
    entry.date ?? (entry.publishedAt ?? entry.createdAt).toISOString();

  const url = absoluteUrl(origin, `/diary/${entry.slug}`);
  const description = excerptOf(entry.content, 160);

  // An entry without a title takes its opening as the headline. Printing that same text again as
  // the body would read as a duplicate, so the body appears only when the headline is an excerpt.
  const showsBody =
    entry.title !== null ||
    summary !== excerptOf(entry.content, entry.content.length);

  const image = socialCardUrl(origin, {
    date: entry.date,
    description,
    title,
  });

  const graph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      articleSchema({
        image,
        locale: SITE_LOCALE,
        origin,
        post: {
          category: null,
          description,
          publishedAt: entry.publishedAt,
          readingMinutes: null,
          tags: entry.tags,
          title,
          updatedAt: null,
        },
        url,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "日记", url: `${origin}/diary` },
          { name: title, url },
        ],
      }),
    ],
  };

  return (
    <ContentFrame width="reading">
      <JsonLd data={graph} />
      <article
        className="border-border bg-card text-card-foreground shadow-ba rounded-card flex flex-col gap-8 p-5 sm:p-8 print:border-0 print:p-0 print:shadow-none"
        data-slot="diary-entry"
      >
        <header className="flex flex-col gap-4">
          <Breadcrumbs
            items={[
              { href: "/", label: "首页" },
              { href: "/diary", label: "日记" },
              { label: title },
            ]}
          />
          <div className="text-muted-foreground flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
            {date === null ? null : <time dateTime={dateTime}>{date}</time>}
            {[
              { label: "心情", value: entry.mood },
              { label: "天气", value: entry.weather },
              { label: "地点", value: entry.location },
            ].flatMap((part) =>
              part.value === null
                ? []
                : [<span key={part.label}>{part.value}</span>]
            )}
          </div>
          <h1 className="ba-section-title font-heading text-foreground text-4xl leading-tight font-bold tracking-tight wrap-anywhere">
            <TitleTransition name={`diary-title-${entry.id}`}>
              <span>{title}</span>
            </TitleTransition>
          </h1>
          {entry.tags.length === 0 ? null : (
            <ul className="flex flex-wrap gap-1">
              {entry.tags.map((tag) => (
                <li key={tag}>
                  <Link
                    className={compactLink}
                    href={`/diary?tag=${encodeURIComponent(tag)}`}
                  >
                    <Badge variant="secondary">{tag}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </header>

        {showsBody ? (
          <p className="max-w-measure leading-relaxed whitespace-pre-line">
            {entry.content}
          </p>
        ) : null}

        <DiaryImages
          images={diaryImageSources(entry)}
          preloadFirst
          title={title}
        />
        <ShareActions label="分享这篇日记" title={title} url={url} />
      </article>
    </ContentFrame>
  );
};

export default DiaryEntryPage;
