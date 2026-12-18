import type { Context } from "hono";

import { isNoStorePublicApiPath, publicApiCorsHeaders } from "@hataraku/api";

const API_PREFIX = "/api";
const DOCS_PATH = "/";

const isApiPath = (pathname: string): boolean =>
  pathname === API_PREFIX || pathname.startsWith(`${API_PREFIX}/`);

/**
 * CORS for the standalone server's OpenAPI surface.
 *
 * The web app answers the same routes in process and applies the same shared allowlist. Keeping
 * this middleware beside the standalone app makes the two deployments answer a browser alike:
 * public reads get a wildcard origin, writes and auth paths get none, and a write preflight never
 * receives a grant.
 */
export const publicCors = async (
  c: Context,
  next: () => Promise<void>
): Promise<Response | undefined> => {
  const { pathname } = new URL(c.req.url);

  if (!isApiPath(pathname)) {
    await next();

    return undefined;
  }

  const relativePath = pathname.slice(API_PREFIX.length) || DOCS_PATH;

  const cors = publicApiCorsHeaders(
    c.req.method,
    relativePath,
    c.req.header("access-control-request-method")
  );

  if (c.req.method === "OPTIONS") {
    return cors === null
      ? await c.notFound()
      : new Response(null, { headers: cors, status: 204 });
  }

  await next();

  if (cors === null || isNoStorePublicApiPath(relativePath)) {
    c.header("cache-control", "no-store");
  }

  if (cors !== null) {
    for (const [name, value] of Object.entries(cors)) {
      c.header(name, value);
    }
  }

  return undefined;
};
