import { loadSiteIdentity } from "#src/components/site-content.ts";
import { absoluteUrl, excerptOf, siteOrigin } from "#src/components/site.ts";
import { conditionalTextResponse } from "#src/lib/conditional-text-response.ts";
import { microTitle } from "#src/lib/micro-title.ts";
import { collectionFeed } from "#src/server/collection-feed.ts";
import { serverCall } from "#src/server/query.ts";

export const dynamic = "force-dynamic";

const FEED_LIMIT = 20;

const GET = async (request: Request): Promise<Response> => {
  const [origin, site, notes] = await Promise.all([
    siteOrigin(),
    loadSiteIdentity(),
    serverCall.content.micro.list({ page: 1, pageSize: FEED_LIMIT }),
  ]);

  const body = collectionFeed({
    description: "短句、代码片段、对话与音乐组成的碎片流。",
    items: notes.items.map((entry) => ({
      categories: entry.tags,
      content: entry.content,
      description: excerptOf(entry.content, 240),
      link: absoluteUrl(origin, `/notes/${entry.slug}`),
      publishedAt: entry.publishedAt ?? entry.createdAt,
      title: microTitle(entry.content, 80),
    })),
    link: absoluteUrl(origin, "/notes"),
    self: absoluteUrl(origin, "/notes/feed.xml"),
    title: `${site.title} · 微言`,
  });

  return conditionalTextResponse(request, body, {
    cacheControl: "public, max-age=0, s-maxage=1800",
    contentType: "application/rss+xml; charset=utf-8",
  });
};

export { GET };
