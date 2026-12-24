import "server-only";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";

import {
  appRouter,
  isNoStorePublicApiPath,
  publicApiCorsHeaders,
  resolveApiToken,
} from "@hataraku/api";
import type { Context } from "@hataraku/api";
import { publicApiDocumentationResponse } from "@hataraku/api/public-openapi";
import { createAuth, createInvitationSender } from "@hataraku/auth";
import type { Auth } from "@hataraku/auth";
import { createDb } from "@hataraku/db";
import type { Database } from "@hataraku/db";

import { SITE_AUTHOR, SITE_EMAIL, siteOrigin } from "#src/components/site.ts";
import { readEnv } from "#src/server/env.ts";

/**
 * The web deployment serves the API itself. Proxying these routes back to the deployment's own
 * origin made the function call itself and the edge answer 508 INFINITE_LOOP_DETECTED. This module
 * is the one place that owns the database, the Better Auth instance and the two transports, so both
 * the route handlers and server components reach them in process.
 *
 * Two surfaces leave this module. The RPC transport is the first-party channel: the web app calls
 * it in process and the mobile client will call it over HTTP. The OpenAPI transport is the public
 * contract; its document is curated from the allowlist in the API package, because the router also
 * carries admin and per-user procedures that are internal.
 */

/** The API prefix that serves the OpenAPI document and the procedures exposed over HTTP. */
const API_PREFIX = "/api";

/** Better Auth owns everything under this path; it is matched before the OpenAPI transport. */
const AUTH_PREFIX = `${API_PREFIX}/auth`;

/** Where the reference UI lives, under the API prefix. */
const DOCS_PATH = "/";

const logServerError = (cause: unknown) => {
  if (!(cause instanceof ORPCError) || cause.status >= 500) {
    console.error(cause);
  }
};

const rpcHandler = new RPCHandler(appRouter, {
  interceptors: [onError(logServerError)],
});

// No plugins: the document and the reference UI come from the shared public contract module,
// which applies the allowlist and the cache outside the handler.
const openApiHandler = new OpenAPIHandler(appRouter, {
  interceptors: [onError(logServerError)],
});

const withHeaders = (
  response: Response,
  headers: Record<string, string>
): Response => {
  const merged = new Headers(response.headers);

  for (const [name, value] of Object.entries(headers)) {
    merged.set(name, value);
  }

  return new Response(response.body, {
    headers: merged,
    status: response.status,
    statusText: response.statusText,
  });
};

const noStore = (response: Response): Response =>
  withHeaders(response, { "cache-control": "no-store" });

/**
 * The database is created on first use rather than at import: a production build imports this
 * module without a database, and connecting is the request handler's job, not the bundler's.
 */
let database: Database | undefined;

export const getDb = (): Database => {
  database ??= createDb(readEnv().DATABASE_URL);

  return database;
};

/** One Better Auth instance per process, configured exactly as the standalone API configures it. */
let auth: Auth | undefined;

export const getAuth = (): Auth => {
  if (auth === undefined) {
    const env = readEnv();

    auth = createAuth({
      baseURL: env.BETTER_AUTH_URL,
      db: getDb(),
      emailFrom: env.EMAIL_FROM,
      resendApiKey: env.RESEND_API_KEY,
      secret: env.BETTER_AUTH_SECRET,
      signInMaxAttempts: env.AUTH_SIGN_IN_MAX_ATTEMPTS,
      signUpMaxAttempts: env.AUTH_SIGN_UP_MAX_ATTEMPTS,
      turnstileSecretKey: env.TURNSTILE_SECRET_KEY,
    });
  }

  return auth;
};

const notFound = () => new Response("Not Found", { status: 404 });

const normalizeApiPathname = (pathname: string): string => {
  const trimmed = pathname.replace(/\/+$/u, "");

  return trimmed === "" ? "/" : trimmed;
};

const normalizedApiRequest = (request: Request): Request => {
  const url = new URL(request.url);
  const pathname = normalizeApiPathname(url.pathname);

  if (pathname === url.pathname) {
    return request;
  }

  url.pathname = pathname;

  return new Request(url, request);
};

/**
 * Handles one request for a catch-all transport route without leaving the process.
 *
 * /api/auth/* belongs to Better Auth, /rpc/* to the RPC transport, and the rest of /api/* to the
 * OpenAPI transport. The context is built per request, so a procedure sees the visitor's session
 * and no other request's. Trailing slashes under /api are normalized before dispatch so a
 * cross-origin read or preflight never loses its CORS headers to a routing redirect.
 *
 * CORS is deliberately narrow: only the public read allowlist (and the document itself) answers
 * preflight, and only GET/HEAD carry a wildcard origin. Admin and auth paths fall through with no
 * CORS headers, and /rpc never gets one, so a browser on another origin cannot use the first-party
 * channel. Native apps call /rpc without a browser origin and do not need CORS.
 */
export const handleApiRequest = async (
  request: Request,
  prefix: typeof API_PREFIX | "/rpc"
) => {
  const apiRequest =
    prefix === API_PREFIX ? normalizedApiRequest(request) : request;

  const { pathname } = new URL(apiRequest.url);

  const relativePath =
    prefix === API_PREFIX
      ? pathname.slice(API_PREFIX.length) || DOCS_PATH
      : pathname;

  if (prefix === API_PREFIX) {
    if (apiRequest.method === "OPTIONS") {
      const headers = publicApiCorsHeaders(
        "OPTIONS",
        relativePath,
        apiRequest.headers.get("access-control-request-method") ?? undefined
      );

      return headers === null
        ? noStore(notFound())
        : new Response(null, { headers, status: 204 });
    }

    const documentation = await publicApiDocumentationResponse(
      apiRequest,
      relativePath,
      {
        contact: { email: SITE_EMAIL, name: SITE_AUTHOR },
        guidePath: "/docs/api",
        iconPath: "/icon.svg",
        origin: await siteOrigin(),
        specPath: "/api/openapi.json",
      }
    );

    if (documentation !== undefined) {
      return documentation;
    }
  }

  if (
    prefix === API_PREFIX &&
    (pathname === AUTH_PREFIX || pathname.startsWith(`${AUTH_PREFIX}/`))
  ) {
    return noStore(await getAuth().handler(apiRequest));
  }

  const db = getDb();

  const session = await getAuth().api.getSession({
    headers: apiRequest.headers,
  });

  const context: Context = {
    apiToken:
      session === null
        ? await resolveApiToken(db, apiRequest.headers.get("authorization"))
        : null,
    db,
    sendAuthorInvitation: createInvitationSender({
      baseURL: readEnv().BETTER_AUTH_URL,
      emailFrom: readEnv().EMAIL_FROM,
      resendApiKey: readEnv().RESEND_API_KEY,
    }),
    session,
  };

  if (prefix === "/rpc") {
    const { matched, response } = await rpcHandler.handle(request, {
      context,
      prefix: "/rpc",
    });

    return noStore(matched ? response : notFound());
  }

  const wantsHead = apiRequest.method === "HEAD";

  const transportRequest = wantsHead
    ? new Request(apiRequest, { method: "GET" })
    : apiRequest;

  const { matched, response } = await openApiHandler.handle(transportRequest, {
    context,
    prefix: API_PREFIX,
  });

  if (!matched) {
    return noStore(notFound());
  }

  const result = wantsHead
    ? new Response(null, {
        headers: response.headers,
        status: response.status,
        statusText: response.statusText,
      })
    : response;

  const cors = publicApiCorsHeaders(apiRequest.method, relativePath);

  if (cors === null) {
    return noStore(result);
  }

  return withHeaders(
    result,
    isNoStorePublicApiPath(relativePath)
      ? { ...cors, "cache-control": "no-store" }
      : cors
  );
};
