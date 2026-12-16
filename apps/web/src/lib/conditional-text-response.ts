import { createHash } from "node:crypto";

interface TextResponseOptions {
  cacheControl: string;
  contentType: string;
}

const etagFor = (body: string): string =>
  `"${createHash("sha256").update(body).digest("base64url")}"`;

const matchesEtag = (header: string | null, etag: string): boolean => {
  if (header === null) {
    return false;
  }

  return header.split(",").some((entry) => {
    const candidate = entry.trim();

    return candidate === "*" || candidate === etag || candidate === `W/${etag}`;
  });
};

/**
 * A text response for feed and machine endpoints with a strong ETag. A matching
 * `If-None-Match` returns 304 with the validators intact so readers can skip resending large
 * XML/text bodies while still revalidating against the current content.
 */
export const conditionalTextResponse = (
  request: Request,
  body: string,
  { cacheControl, contentType }: TextResponseOptions
): Response => {
  const etag = etagFor(body);

  const headers = {
    "cache-control": cacheControl,
    "content-type": contentType,
    etag,
  };

  return matchesEtag(request.headers.get("if-none-match"), etag)
    ? new Response(null, { headers, status: 304 })
    : new Response(body, { headers });
};
