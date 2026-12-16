import { loadSiteIdentity } from "#src/components/site-content.ts";
import { absoluteUrl, escapeXml, siteOrigin } from "#src/components/site.ts";
import { conditionalTextResponse } from "#src/lib/conditional-text-response.ts";

/** Browser-discoverable search description (OpenSearch 1.1). */
export const dynamic = "force-dynamic";

const GET = async (request: Request): Promise<Response> => {
  const [origin, site] = await Promise.all([siteOrigin(), loadSiteIdentity()]);

  const template = `${absoluteUrl(origin, "/search")}?q={searchTerms}`;
  const suggestions = `${absoluteUrl(origin, "/opensearch/suggestions")}?q={searchTerms}`;

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">',
    `  <ShortName>${escapeXml(site.name)}</ShortName>`,
    `  <Description>${escapeXml(site.description)}</Description>`,
    "  <InputEncoding>UTF-8</InputEncoding>",
    `  <Url type="text/html" method="get" template="${escapeXml(template)}" />`,
    `  <Url type="application/x-suggestions+json" template="${escapeXml(suggestions)}" />`,
    "</OpenSearchDescription>",
    "",
  ].join("\n");

  return conditionalTextResponse(request, body, {
    cacheControl: "public, max-age=3600, s-maxage=3600",
    contentType: "application/opensearchdescription+xml; charset=utf-8",
  });
};

export { GET };
