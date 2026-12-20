import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import type { Context as HonoContext } from "hono";

import { appRouter, resolveApiToken } from "@hataraku/api";
import type { Context } from "@hataraku/api";
import { publicApiDocumentationResponse } from "@hataraku/api/public-openapi";

import { auth, db } from "#src/context.ts";
import { env } from "#src/env.ts";

const logServerError = (cause: unknown) => {
  if (!(cause instanceof ORPCError) || cause.status >= 500) {
    console.error(cause);
  }
};

const mount =
  (
    handler: RPCHandler<Context> | OpenAPIHandler<Context>,
    prefix: `/${string}`
  ) =>
  async (c: HonoContext) => {
    const url = new URL(c.req.url);

    if (prefix === "/api") {
      const pathname = url.pathname.replace(/\/+$/u, "") || "/";

      if (pathname !== url.pathname) {
        url.pathname = pathname;
      }
    }

    const apiRequest =
      url.href === c.req.url ? c.req.raw : new Request(url, c.req.raw);

    if (prefix === "/api") {
      const relativePath = url.pathname.slice("/api".length) || "/";

      const documentation = await publicApiDocumentationResponse(
        apiRequest,
        relativePath,
        {
          origin: url.origin,
          specPath: "/api/spec.json",
        }
      );

      if (documentation !== undefined) {
        return documentation;
      }
    }

    const session = await auth.api.getSession({
      headers: apiRequest.headers,
    });

    const apiToken =
      session === null
        ? await resolveApiToken(db, apiRequest.headers.get("authorization"))
        : null;

    const wantsHead = prefix === "/api" && apiRequest.method === "HEAD";

    const transportRequest = wantsHead
      ? new Request(apiRequest, { method: "GET" })
      : apiRequest;

    const { matched, response } = await handler.handle(transportRequest, {
      // The API owns the rule that reads the allowlist; the server only hands it over.
      context: { adminEmails: env.ADMIN_EMAILS, apiToken, db, session },
      prefix,
    });

    if (!matched) {
      return await c.notFound();
    }

    if (wantsHead) {
      return new Response(null, {
        headers: response.headers,
        status: response.status,
        statusText: response.statusText,
      });
    }

    return c.newResponse(response.body, response);
  };

export const rpc = mount(
  new RPCHandler(appRouter, { interceptors: [onError(logServerError)] }),
  "/rpc"
);

export const openApi = mount(
  new OpenAPIHandler(appRouter, {
    interceptors: [onError(logServerError)],
  }),
  "/api"
);
