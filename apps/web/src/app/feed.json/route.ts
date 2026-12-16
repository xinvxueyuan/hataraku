import { contentPath, contentSegment } from "#src/components/content-path.ts";
import {
  describeSite,
  loadDatedPosts,
  loadPostBody,
  loadSiteProfile,
} from "#src/components/site-content.ts";
import {
  absoluteUrl,
  excerptOf,
  rfc3339,
  SITE_LANGUAGE,
  siteOrigin,
} from "#src/components/site.ts";
import { conditionalTextResponse } from "#src/lib/conditional-text-response.ts";

/**
 * JSON Feed 1.1 over the same rows as the RSS and Atom feeds.
 *
 * JSON Feed is for readers and tools that prefer JSON to XML. The full article stays in the XML
 * feeds; this entry carries a plain-text excerpt so a JSON consumer can preview a post without
 * opening the site. The body goes through the same Markdown stripping the `llms` files use.
 */

export const dynamic = "force-dynamic";

const FEED_PATH = "/feed.json";
const FEED_ITEM_LIMIT = 20;

const GET = async (request: Request): Promise<Response> => {
  const origin = await siteOrigin();

  const [posts, profile] = await Promise.all([
    loadDatedPosts(),
    loadSiteProfile(),
  ]);

  const site = describeSite(profile);
  const latest = posts.slice(0, FEED_ITEM_LIMIT);

  const bodies = new Map(
    await Promise.all(
      latest.map(
        async (post) =>
          [
            contentSegment(post),
            await loadPostBody(contentSegment(post)),
          ] as const
      )
    )
  );

  const items = latest.map((post) => {
    const url = absoluteUrl(origin, contentPath("/blog", post));
    const body = bodies.get(contentSegment(post))?.trim() ?? "";
    const modified = post.updatedAt ?? post.publishedAt;

    const tags = [post.categorySlug, ...post.tags].filter(
      (tag): tag is string => tag !== null
    );

    return {
      authors: [{ name: site.author, url: origin }],
      content_text: body === "" ? undefined : excerptOf(body, 4000),
      date_modified: rfc3339(modified),
      date_published: rfc3339(post.publishedAt),
      id: url,
      summary: post.description ?? (body === "" ? "" : excerptOf(body, 240)),
      tags,
      title: post.title,
      url,
    };
  });

  const payload = {
    authors: [{ name: site.author, url: origin }],
    description: site.description,
    feed_url: absoluteUrl(origin, FEED_PATH),
    home_page_url: absoluteUrl(origin, "/"),
    icon: absoluteUrl(origin, "/icons/icon-512.png"),
    items,
    language: SITE_LANGUAGE,
    title: site.title,
    version: "https://jsonfeed.org/version/1.1",
  };

  return conditionalTextResponse(request, JSON.stringify(payload), {
    cacheControl: "public, max-age=0, s-maxage=1800",
    contentType: "application/feed+json; charset=utf-8",
  });
};

export { GET };
