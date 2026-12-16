import { describeSite, loadSiteProfile } from "#src/components/site-content.ts";
import { absoluteUrl, siteOrigin } from "#src/components/site.ts";
import { conditionalTextResponse } from "#src/lib/conditional-text-response.ts";

/**
 * RFC 9116 security contact.
 *
 * The address comes from the same site profile the About page shows; `Expires` is the next UTC
 * midnight one year ahead, stable for the whole day so the body agrees with its one-day cache
 * lifetime and conditional validation can succeed.
 */
export const dynamic = "force-dynamic";

const expiryForToday = (): string => {
  const expires = new Date();

  expires.setUTCHours(0, 0, 0, 0);
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);

  return expires.toISOString();
};

const GET = async (request: Request): Promise<Response> => {
  const [origin, profile] = await Promise.all([
    siteOrigin(),
    loadSiteProfile(),
  ]);

  const site = describeSite(profile);
  const expires = expiryForToday();

  const body = [
    `Contact: mailto:${site.email}`,
    `Expires: ${expires}`,
    "Preferred-Languages: zh-CN, en",
    `Canonical: ${absoluteUrl(origin, "/.well-known/security.txt")}`,
    "",
  ].join("\n");

  return conditionalTextResponse(request, body, {
    cacheControl: "public, max-age=86400",
    contentType: "text/plain; charset=utf-8",
  });
};

export { GET };
