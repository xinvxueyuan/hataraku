import { escapeXml, rfc822 } from "#src/components/site.ts";

interface CollectionFeedItem {
  categories?: readonly string[];
  content: string;
  description?: string;
  link: string;
  publishedAt: Date;
  title: string;
}

interface CollectionFeedInput {
  description: string;
  items: readonly CollectionFeedItem[];
  link: string;
  self: string;
  title: string;
}

/** One RSS 2.0 channel for a collection whose rows have no article body to parse. */
export const collectionFeed = ({
  description,
  items,
  link,
  self,
  title,
}: CollectionFeedInput): string => {
  let newest: Date | null = null;

  for (const item of items) {
    if (newest === null || item.publishedAt > newest) {
      newest = item.publishedAt;
    }
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    "  <channel>",
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(link)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    "    <language>zh-CN</language>",
    "    <generator>hataraku</generator>",
    "    <ttl>60</ttl>",
    `    <atom:link href="${escapeXml(self)}" rel="self" type="application/rss+xml" />`,
  ];

  if (newest !== null) {
    lines.push(
      `    <lastBuildDate>${escapeXml(rfc822(newest))}</lastBuildDate>`
    );
  }

  for (const item of items) {
    lines.push(
      "    <item>",
      `      <title>${escapeXml(item.title)}</title>`,
      `      <link>${escapeXml(item.link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(item.link)}</guid>`,
      `      <pubDate>${escapeXml(rfc822(item.publishedAt))}</pubDate>`
    );

    for (const category of item.categories ?? []) {
      lines.push(`      <category>${escapeXml(category)}</category>`);
    }

    if (item.description !== undefined) {
      lines.push(
        `      <description>${escapeXml(item.description)}</description>`
      );
    }

    lines.push(
      `      <content:encoded>${escapeXml(item.content)}</content:encoded>`,
      "    </item>"
    );
  }

  lines.push("  </channel>", "</rss>", "");

  return lines.join("\n");
};
