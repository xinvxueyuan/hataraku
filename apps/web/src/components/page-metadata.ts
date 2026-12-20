import type { Metadata } from "next";

import { loadSiteIdentity } from "#src/components/site-content.ts";
import {
  SITE_FEED_TYPES,
  SITE_OG_LOCALE,
  siteOrigin,
} from "#src/components/site.ts";
import { socialCardUrl } from "#src/lib/social-card.ts";

interface PageMetadataInput {
  description: string;
  keywords?: string[];
  path: string;
  robots?: Metadata["robots"];
  title: string;
}

/**
 * Metadata for a public page that is not a database article.
 *
 * The root layout supplies the site identity, but a page's own title does not flow into the root
 * OpenGraph object: without this helper every shared link would carry the site name instead of the
 * page name. One builder keeps the canonical URL, the social card and the Twitter card in step.
 */
export const pageMetadata = async ({
  description,
  keywords,
  path,
  robots,
  title,
}: PageMetadataInput): Promise<Metadata> => {
  const [origin, site] = await Promise.all([siteOrigin(), loadSiteIdentity()]);
  const image = socialCardUrl(origin, { description, title });

  const metadata: Metadata = {
    alternates: { canonical: path, types: SITE_FEED_TYPES },
    authors: [{ name: site.author }],
    description,
    keywords,
    openGraph: {
      description,
      images: [{ alt: title, height: 630, url: image, width: 1200 }],
      locale: SITE_OG_LOCALE,
      siteName: site.title,
      title,
      type: "website",
      url: path,
    },
    title,
    twitter: {
      card: "summary_large_image",
      description,
      images: [{ alt: title, height: 630, url: image, width: 1200 }],
      title,
    },
  };

  if (robots !== undefined) {
    metadata.robots = robots;
  }

  return metadata;
};

/**
 * Home metadata: the site identity is the page identity, so the layout's title stays in place and
 * canonical, Open Graph and Twitter values share one description. Next resolves the root canonical
 * and `og:url` to the bare origin, and the sitemap's homepage entry matches that shape.
 */
export const homeMetadata = async (): Promise<Metadata> => {
  const [origin, site] = await Promise.all([siteOrigin(), loadSiteIdentity()]);

  const image = socialCardUrl(origin, {
    description: site.description,
    title: site.title,
  });

  return {
    alternates: { canonical: "/", types: SITE_FEED_TYPES },
    description: site.description,
    openGraph: {
      description: site.description,
      images: [{ alt: site.title, height: 630, url: image, width: 1200 }],
      locale: SITE_OG_LOCALE,
      siteName: site.title,
      title: site.title,
      type: "website",
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      description: site.description,
      images: [{ alt: site.title, height: 630, url: image, width: 1200 }],
      title: site.title,
    },
  };
};
