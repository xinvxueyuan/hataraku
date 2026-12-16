import { loadSiteIdentity } from "#src/components/site-content.ts";
import {
  absoluteUrl,
  dateOnly,
  excerptOf,
  siteOrigin,
} from "#src/components/site.ts";
import { conditionalTextResponse } from "#src/lib/conditional-text-response.ts";
import { collectionFeed } from "#src/server/collection-feed.ts";
import { serverCall } from "#src/server/query.ts";

export const dynamic = "force-dynamic";

const FEED_LIMIT = 20;

const GET = async (request: Request): Promise<Response> => {
  const [origin, site, diary] = await Promise.all([
    siteOrigin(),
    loadSiteIdentity(),
    serverCall.media.diary.list({ page: 1, pageSize: FEED_LIMIT }),
  ]);

  const body = collectionFeed({
    description: "按日期记录的生活片段、心情、天气与地点。",
    items: diary.items.map((entry) => {
      const publishedAt =
        entry.publishedAt ??
        (entry.date === null
          ? entry.createdAt
          : new Date(`${entry.date}T00:00:00.000Z`));

      return {
        categories: entry.tags,
        content: entry.content,
        description: excerptOf(entry.content, 240),
        link: absoluteUrl(origin, `/diary/${entry.slug}`),
        publishedAt,
        title: entry.title ?? `日记 ${entry.date ?? dateOnly(entry.createdAt)}`,
      };
    }),
    link: absoluteUrl(origin, "/diary"),
    self: absoluteUrl(origin, "/diary/feed.xml"),
    title: `${site.title} · 日记`,
  });

  return conditionalTextResponse(request, body, {
    cacheControl: "public, max-age=0, s-maxage=1800",
    contentType: "application/rss+xml; charset=utf-8",
  });
};

export { GET };
