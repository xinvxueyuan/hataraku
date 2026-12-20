import "@hataraku/ui/globals.css";
import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { BaClickPulse } from "#src/components/ba-click-pulse.tsx";
import { GlobalSearchShortcut } from "#src/components/global-search-shortcut.tsx";
import { Header } from "#src/components/header.tsx";
import { Providers } from "#src/components/providers.tsx";
import { SiteAnalyticsMount } from "#src/components/site-analytics-mount.tsx";
import {
  loadSiteIdentity,
  loadSiteProfile,
} from "#src/components/site-content.ts";
import { SiteFooter } from "#src/components/site-footer.tsx";
import {
  SITE_FEED_TYPES,
  SITE_LOCALE,
  SITE_OG_LOCALE,
  siteOrigin,
} from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { socialCardUrl } from "#src/lib/social-card.ts";
import { personSchema, websiteSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";

/**
 * Site metadata, inherited by every page that does not override a field.
 *
 * The names come from the site profile, through the same `loadSiteIdentity()` the header and the
 * footer read: the identity falls back to the `SITE_*` constants when the row (or a column) is
 * missing, so a fresh database renders the same title a configured one does. The helper is wrapped
 * in React `cache`, and the docs name exactly this case — "React `cache` can be used if `fetch` is
 * unavailable" — so `generateMetadata` and the layout body share one profile read per request.
 *
 * `metadataBase` makes the relative canonical and Open Graph URLs absolute, and the title template
 * turns a page's own title ("归档") into "归档 · 夜行栈" without each page repeating the suffix.
 * `url: "./"` is resolved against the current path, so every page reports its own address.
 */
export const generateMetadata = async (): Promise<Metadata> => {
  const [origin, site] = await Promise.all([siteOrigin(), loadSiteIdentity()]);

  const image = socialCardUrl(origin, {
    description: site.tagline ?? site.description,
    title: site.title,
  });

  return {
    alternates: {
      canonical: "./",
      types: SITE_FEED_TYPES,
    },
    applicationName: site.title,
    authors: [{ name: site.author }],
    description: site.description,
    metadataBase: new URL(origin),
    openGraph: {
      description: site.description,
      images: [{ alt: site.title, height: 630, url: image, width: 1200 }],
      locale: SITE_OG_LOCALE,
      siteName: site.title,
      title: site.title,
      type: "website",
      url: "./",
    },
    robots: { follow: true, index: true },
    title: { default: site.title, template: `%s · ${site.name}` },
    twitter: {
      card: "summary_large_image",
      description: site.description,
      images: [{ alt: site.title, height: 630, url: image, width: 1200 }],
      title: site.title,
    },
  };
};

const skipLinkClass =
  "sr-only rounded-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:border focus:border-border focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-ba-control focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

const RootLayout = async ({ children }: { children: ReactNode }) => {
  const [requestHeaders, origin, site, profile] = await Promise.all([
    headers(),
    siteOrigin(),
    loadSiteIdentity(),
    loadSiteProfile(),
  ]);

  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  const sameAs = [
    ...new Set(
      Object.values(profile?.social ?? {}).filter((value) =>
        /^https?:\/\//u.test(value)
      )
    ),
  ];

  const siteGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      personSchema({ origin, sameAs, site }),
      websiteSchema({ locale: SITE_LOCALE, origin, site }),
    ],
  };

  return (
    <html lang={SITE_LOCALE} suppressHydrationWarning>
      <body>
        <JsonLd data={siteGraph} />
        <Providers nonce={nonce}>
          <GlobalSearchShortcut />
          <BaClickPulse />
          <div className="flex min-h-svh flex-col">
            <a className={skipLinkClass} href="#content">
              跳到正文
            </a>
            <Header />
            <main
              className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-14 print:max-w-none print:px-0 print:py-0"
              id="content"
              tabIndex={-1}
            >
              {children}
            </main>
            <SiteFooter />
          </div>
        </Providers>
        <SiteAnalyticsMount nonce={nonce} />
      </body>
    </html>
  );
};

export default RootLayout;
