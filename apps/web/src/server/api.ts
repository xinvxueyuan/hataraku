import "server-only";
import { createHash } from "node:crypto";

import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";

import {
  appRouter,
  isNoStorePublicApiPath,
  isPublicApiProcedure,
  PUBLIC_API_TAGS,
  publicApiCorsHeaders,
  resolveApiToken,
  writeApiSecurity,
  WRITE_API_ROUTES,
} from "@hataraku/api";
import type { Context } from "@hataraku/api";
import { createAuth } from "@hataraku/auth";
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

/** The two document spellings are equivalent; external tools expect both. */
const SPEC_PATHS = new Set(["/spec.json", "/openapi.json"]);

/** Where the reference UI lives, under the API prefix. */
const DOCS_PATH = "/";

/** The reference UI fetches the document from this same origin. */
const PUBLIC_SPEC_PATH = `${API_PREFIX}/openapi.json`;

/** The API reference bundle is pinned and integrity-checked; never point this at `latest`. */
const SCALAR_SCRIPT_SRC =
  "https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.88.0/dist/browser/standalone.js";

const SCALAR_SCRIPT_INTEGRITY =
  "sha384-EqxZbpc6fWzLoOtNJjm24j61zNQ6Rx5036TDFn84mI+ScgpUOYBghjuYMGddOviy";

/**
 * The inline boot script; its hash is derived at load so the policy cannot drift. It fetches the
 * same-origin document itself and mounts Scalar with that content, removing the fallback only after
 * the mount succeeds: a missing bundle, a failed fetch or a render error leaves the links in place.
 *
 * The reference page is not rendered by Next, so it cannot read the theme context; it reads the
 * same `next-themes` storage key the app writes and forces Scalar into that mode. Without this,
 * Scalar falls back to the operating-system scheme and can render dark on a light site.
 */
const SCALAR_BOOT_SCRIPT = `
      const storedTheme = (() => {
        try {
          return localStorage.getItem("theme");
        } catch {
          return null;
        }
      })();
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const dark = storedTheme === "dark" || (storedTheme !== "light" && prefersDark);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      fetch("${PUBLIC_SPEC_PATH}")
        .then((response) =>
          response.ok ? response.json() : Promise.reject(new Error("spec"))
        )
        .then((spec) => {
          Scalar.createApiReference("#app", {
            content: spec,
            forceDarkModeState: dark ? "dark" : "light",
            hideDarkModeToggle: true,
            showDeveloperTools: "never",
            telemetry: false,
          });
          document.getElementById("api-fallback")?.remove();
        })
        .catch((error) => {
          console.error("API reference failed to load", error);
        });
    `;

const SCALAR_BOOT_SCRIPT_HASH = `sha256-${createHash("sha256")
  .update(SCALAR_BOOT_SCRIPT, "utf-8")
  .digest("base64")}`;

const SCALAR_CSP = [
  "default-src 'self'",
  `script-src 'self' ${SCALAR_SCRIPT_SRC} '${SCALAR_BOOT_SCRIPT_HASH}'`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join("; ");

const logServerError = (cause: unknown) => {
  if (!(cause instanceof ORPCError) || cause.status >= 500) {
    console.error(cause);
  }
};

const rpcHandler = new RPCHandler(appRouter, {
  interceptors: [onError(logServerError)],
});

// No plugins: the document and the reference UI are served below, where the cache and the curated
// allowlist are visible in one place instead of inside a handler interceptor.
const openApiHandler = new OpenAPIHandler(appRouter, {
  interceptors: [onError(logServerError)],
});

const openApiGenerator = new OpenAPIGenerator({
  schemaConverters: [new ZodToJsonSchemaConverter()],
});

type OpenApiDocument = Awaited<ReturnType<OpenAPIGenerator["generate"]>>;

/**
 * One document per origin, generated once.
 *
 * The document is a function of the router and its route metadata, not of database rows, so a
 * process can keep it for its lifetime: a deploy starts a new process and a dev edit reloads this
 * module, which is also the invalidation story. The origin is part of the key because previews and
 * local runs fall back to the request host when BETTER_AUTH_URL is unset.
 */
const documents = new Map<string, Promise<OpenApiDocument>>();

const HTTP_METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
] as const;

/**
 * oRPC documents every non-primitive query parameter as deepObject (`?tagSlugs[0]=git`). Its
 * reader also accepts repeated keys (`?tagSlugs=git&tagSlugs=windows`), and that is the form
 * the API guide shows and a generated client should send, so array query parameters are
 * republished as the OpenAPI form style.
 */
const publishFormStyleArrays = (document: OpenApiDocument) => {
  for (const pathItem of Object.values(document.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      for (const parameter of pathItem?.[method]?.parameters ?? []) {
        if (
          "schema" in parameter &&
          parameter.in === "query" &&
          parameter.schema !== undefined &&
          "type" in parameter.schema &&
          parameter.schema.type === "array"
        ) {
          parameter.style = "form";
          parameter.explode = true;
        }
      }
    }
  }
};

const buildDocument = async (origin: string): Promise<OpenApiDocument> => {
  const document = await openApiGenerator.generate(appRouter, {
    components: {
      securitySchemes: {
        bearerToken: {
          bearerFormat: "hkr_...",
          scheme: "bearer",
          type: "http",
        },
      },
    },
    externalDocs: {
      description: "API 使用指南",
      url: new URL("/docs/api", origin).toString(),
    },
    filter: (options) => isPublicApiProcedure(options.path),
    info: {
      contact: { email: SITE_EMAIL, name: SITE_AUTHOR },
      description:
        "夜行栈 API：公开只读接口与 Bearer 令牌写入。读取无需鉴权；写入使用带作用域的 API 令牌。跨域请求仍只允许公开 GET、HEAD 与预检。",
      // The repository ships no LICENSE file, so the contract does not claim an open licence.
      license: { name: "All rights reserved" },
      title: "夜行栈 API",
      version: "1.0.0",
    },
    servers: [
      {
        description: "当前站点",
        url: new URL("/api", origin).toString(),
      },
    ],
    tags: [...PUBLIC_API_TAGS],
  });

  for (const route of WRITE_API_ROUTES) {
    const pathItem = document.paths?.[route.path];

    const operation =
      route.method === "POST" ? pathItem?.post : pathItem?.patch;

    if (operation !== undefined) {
      operation.security = writeApiSecurity(route.scope);
    }
  }

  publishFormStyleArrays(document);

  return document;
};

const openApiDocument = async (origin: string): Promise<OpenApiDocument> => {
  const cached = documents.get(origin);

  if (cached !== undefined) {
    return await cached;
  }

  const document = (async (): Promise<OpenApiDocument> => {
    try {
      return await buildDocument(origin);
    } catch (error) {
      // A rejected promise must not poison the cache for the next request.
      documents.delete(origin);
      throw error;
    }
  })();

  documents.set(origin, document);

  return await document;
};

const docsHtml = (title: string): string =>
  [
    "<!doctype html>",
    '<html lang="zh-CN">',
    "  <head>",
    '    <meta charset="utf-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '    <meta name="color-scheme" content="light dark" />',
    `    <title>${title}</title>`,
    '    <link rel="icon" href="/icon.svg" type="image/svg+xml" />',
    "    <style>",
    "      :root { color-scheme: light dark; --page: light-dark(#eaf4ff, #0f1d31); --panel: light-dark(#ffffff, #16273f); --ink: light-dark(#2d4664, #eaf4ff); --muted: light-dark(#52667d, #a9c3da); --edge: light-dark(#b8d4ea, rgb(154 206 240 / 22%)); --link: light-dark(#1b5f8a, #8fd8f5); }",
    '      :root[data-theme="light"] { color-scheme: light; }',
    '      :root[data-theme="dark"] { color-scheme: dark; }',
    "      * { box-sizing: border-box; }",
    "      body { margin: 0; min-height: 100dvh; display: flex; flex-direction: column; background: var(--page); color: var(--ink); font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif; line-height: 1.7; -webkit-font-smoothing: antialiased; }",
    "      #app { width: 100%; }",
    "      #api-fallback { margin: auto; width: calc(100% - 2.5rem); max-width: 40rem; padding: 2.5rem 2rem; background: var(--panel); border: 1px solid var(--edge); border-radius: 1.25rem; }",
    "      #api-fallback h1 { margin: 0 0 0.75rem; font-size: 1.5rem; line-height: 1.3; letter-spacing: -0.01em; }",
    "      #api-fallback p { margin: 0; color: var(--muted); }",
    "      a { color: var(--link); text-underline-offset: 0.2em; }",
    "      a:hover { text-decoration-thickness: 2px; }",
    "    </style>",
    "  </head>",
    "  <body>",
    '    <div id="app"></div>',
    '    <main id="api-fallback">',
    `      <h1>${title}</h1>`,
    '      <p>交互式参考正在加载。如果长时间没有显示，可以直接阅读 <a href="/docs/api">API 使用指南</a>，或获取 <a href="/api/openapi.json">OpenAPI 文档</a>。</p>',
    "    </main>",
    `    <script src="${SCALAR_SCRIPT_SRC}" integrity="${SCALAR_SCRIPT_INTEGRITY}" crossorigin="anonymous" referrerpolicy="no-referrer"></script>`,
    `    <script>${SCALAR_BOOT_SCRIPT}</script>`,
    "  </body>",
    "</html>",
  ].join("\n");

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
 * The document and its reference UI are GET-only and need no database, so they are answered before
 * a session lookup. A HEAD request keeps the headers and drops the body.
 */
const documentationResponse = async (
  request: Request,
  relativePath: string
): Promise<Response | undefined> => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return undefined;
  }

  const isSpec = SPEC_PATHS.has(relativePath);
  const isDocs = relativePath === DOCS_PATH;

  if (!isSpec && !isDocs) {
    return undefined;
  }

  const document = await openApiDocument(await siteOrigin());
  const headers = new Headers(publicApiCorsHeaders("GET", relativePath) ?? {});

  headers.set("cache-control", "public, max-age=60");

  if (isSpec) {
    headers.set("content-type", "application/json; charset=utf-8");

    return new Response(
      request.method === "HEAD" ? null : JSON.stringify(document),
      { headers }
    );
  }

  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("content-security-policy", SCALAR_CSP);

  return new Response(
    request.method === "HEAD" ? null : docsHtml("夜行栈 API 参考"),
    { headers }
  );
};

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
      adminEmails: env.ADMIN_EMAILS,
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

    const documentation = await documentationResponse(apiRequest, relativePath);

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
    adminEmails: readEnv().ADMIN_EMAILS,
    apiToken:
      session === null
        ? await resolveApiToken(db, apiRequest.headers.get("authorization"))
        : null,
    db,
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
