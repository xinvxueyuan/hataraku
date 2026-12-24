import { ORPCError } from "@orpc/client";

import { contentPath, contentSegment } from "#src/components/content-path.ts";
import { loadAllPosts, loadPostBody } from "#src/components/site-content.ts";
import {
  absoluteUrl,
  escapeXml,
  rfc3339,
  rfc822,
  siteOrigin,
} from "#src/components/site.ts";
import { conditionalTextResponse } from "#src/lib/conditional-text-response.ts";
import { renderFeedHtml } from "#src/server/feed-html.ts";
import { serverCall } from "#src/server/query.ts";

export const dynamic = "force-dynamic";

export const GET = async (
  request: Request,
  { params }: { params: Promise<{ slug: string; format: string }> }
) => {
  const { slug, format } = await params;

  if (!["rss.xml", "atom.xml", "feed.json"].includes(format)) {
    return new Response("Not Found", { status: 404 });
  }

  let author: Awaited<ReturnType<typeof serverCall.authors.bySlug>>;

  try {
    author = await serverCall.authors.bySlug({ slug });
  } catch (error) {
    if (
      error instanceof ORPCError &&
      (error.code === "NOT_FOUND" || error.code === "BAD_REQUEST")
    ) {
      return new Response("Not Found", { status: 404 });
    }

    throw error;
  }

  const [origin, posts] = await Promise.all([siteOrigin(), loadAllPosts()]);
  const home = absoluteUrl(origin, `/authors/${slug}`);
  const feedUrl = `${home}/${format}`;

  const items = await Promise.all(
    posts
      .filter((post) => post.authors.some((item) => item.slug === slug))
      .slice(0, 20)
      .map(async (post) => {
        const url = absoluteUrl(origin, contentPath("/blog", post));
        const body = await loadPostBody(contentSegment(post));

        return {
          date: post.publishedAt,
          description: post.description,
          html: await renderFeedHtml(body ?? "", url),
          title: post.title,
          url,
        };
      })
  );

  const options = { cacheControl: "public, max-age=0, s-maxage=1800" };

  if (format === "feed.json") {
    return conditionalTextResponse(
      request,
      JSON.stringify({
        authors: [{ name: author.displayName, url: home }],
        feed_url: feedUrl,
        home_page_url: home,
        items: items.map((item) => ({
          content_html: item.html,
          date_published: item.date === null ? undefined : rfc3339(item.date),
          id: item.url,
          title: item.title,
          url: item.url,
        })),
        title: author.displayName,
        version: "https://jsonfeed.org/version/1.1",
      }),
      { ...options, contentType: "application/feed+json; charset=utf-8" }
    );
  }

  const e = escapeXml;

  const body =
    format === "rss.xml"
      ? [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel>',
          `<title>${e(author.displayName)}</title><link>${e(home)}</link><description>${e(author.bio ?? author.displayName)}</description>`,
          ...items.map(
            (item) =>
              `<item><title>${e(item.title)}</title><link>${e(item.url)}</link><guid>${e(item.url)}</guid>${item.date === null ? "" : `<pubDate>${e(rfc822(item.date))}</pubDate>`}<description>${e(item.description ?? "")}</description><content:encoded>${e(item.html)}</content:encoded></item>`
          ),
          "</channel></rss>",
        ].join("\n")
      : [
          '<?xml version="1.0" encoding="utf-8"?>',
          '<feed xmlns="http://www.w3.org/2005/Atom">',
          `<id>${e(home)}</id><title>${e(author.displayName)}</title><link href="${e(feedUrl)}" rel="self"/><link href="${e(home)}"/>`,
          `<author><name>${e(author.displayName)}</name><uri>${e(home)}</uri></author>`,
          `<updated>${rfc3339(items[0]?.date ?? new Date(0))}</updated>`,
          ...items.map(
            (item) =>
              `<entry><id>${e(item.url)}</id><title>${e(item.title)}</title><link href="${e(item.url)}"/><updated>${rfc3339(item.date ?? new Date(0))}</updated><content type="html">${e(item.html)}</content></entry>`
          ),
          "</feed>",
        ].join("\n");

  return conditionalTextResponse(request, body, {
    ...options,
    contentType:
      format === "rss.xml"
        ? "application/rss+xml; charset=utf-8"
        : "application/atom+xml; charset=utf-8",
  });
};
