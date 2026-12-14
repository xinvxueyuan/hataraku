import { describeSite, loadSiteProfile } from "#src/components/site-content.ts";
import { absoluteUrl, siteOrigin } from "#src/components/site.ts";

/**
 * RFC 9116 security contact.
 *
 * The address comes from the same site profile the About page shows; `Expires` is one year ahead,
 * so a stale file is visibly stale rather than silently claiming to be current forever.
 */
export const dynamic = "force-dynamic";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const GET = async (): Promise<Response> => {
  const [origin, profile] = await Promise.all([
    siteOrigin(),
    loadSiteProfile(),
  ]);

  const site = describeSite(profile);
  const expires = new Date(Date.now() + ONE_YEAR_MS).toISOString();

  const body = [
    `Contact: mailto:${site.email}`,
    `Expires: ${expires}`,
    "Preferred-Languages: zh-CN, en",
    `Canonical: ${absoluteUrl(origin, "/.well-known/security.txt")}`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "cache-control": "public, max-age=86400",
      "content-type": "text/plain; charset=utf-8",
    },
  });
};

export { GET };
