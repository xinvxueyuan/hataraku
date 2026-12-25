import { createHash } from "node:crypto";

import { OpenAPIGenerator } from "@orpc/openapi";
import type { OpenAPIGeneratorGenerateOptions } from "@orpc/openapi";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";

import { appRouter } from "#src/index.ts";
import {
  isApiReferencePath,
  isApiSpecPath,
  isPublicApiProcedure,
  PUBLIC_API_TAGS,
  publicApiCorsHeaders,
  WRITE_API_ROUTES,
  writeApiSecurity,
} from "#src/openapi-public.ts";

/**
 * The public OpenAPI document and its reference page, served by both deployments.
 *
 * The web app and the standalone Hono server expose the same router, so they publish the same
 * curated contract from here: the filter keeps admin and per-user procedures out of the document,
 * every token write carries the scope it enforces, and array query parameters are republished in
 * the form style the API actually accepts. Neither deployment assembles its own copy; a document
 * built per surface is how the standalone reference ended up advertising internal procedures.
 */

export interface PublicApiContact {
  readonly email: string;
  readonly name: string;
}

export interface PublicApiReferenceOptions {
  /** Contact recorded in `info.contact`; omitted when the deployment has none to publish. */
  readonly contact?: PublicApiContact;
  /** Site-relative path of the API guide; omitted when the deployment serves none. */
  readonly guidePath?: `/${string}`;
  /** Site-relative icon the reference page advertises; omitted when the deployment serves none. */
  readonly iconPath?: `/${string}`;
  /** Absolute origin the document's server URL is resolved against. */
  readonly origin: string;
  /** Path the reference page fetches the document from. */
  readonly specPath: `/${string}`;
  /** Title of the reference page; the document title comes from the contract. */
  readonly title?: string;
}

type OpenApiDocument = Awaited<ReturnType<OpenAPIGenerator["generate"]>>;

const API_TITLE = "玖弦小站 API";
const API_VERSION = "1.0.0";

const API_DESCRIPTION =
  "玖弦小站 API：公开只读接口与 Bearer 令牌写入。读取无需鉴权；写入使用带作用域的 API 令牌。跨域请求仍只允许公开 GET、HEAD 与预检。";

const DEFAULT_REFERENCE_TITLE = "玖弦小站 API 参考";

/** The contract's publisher contact, used when a deployment does not supply its own. */
const DEFAULT_CONTACT: PublicApiContact = {
  email: "xinvxueyuan@yeah.net",
  name: "xinvStar",
};

/** The API reference bundle is pinned and integrity-checked; never point this at `latest`. */
const SCALAR_SCRIPT_SRC =
  "https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.88.0/dist/browser/standalone.js";

const SCALAR_SCRIPT_INTEGRITY =
  "sha384-EqxZbpc6fWzLoOtNJjm24j61zNQ6Rx5036TDFn84mI+ScgpUOYBghjuYMGddOviy";

const HTTP_METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
] as const;

const generator = new OpenAPIGenerator({
  schemaConverters: [new ZodToJsonSchemaConverter()],
});

/**
 * oRPC documents every non-primitive query parameter as deepObject (`?tagSlugs[0]=git`). Its
 * reader also accepts repeated keys (`?tagSlugs=git&tagSlugs=windows`), and that is the form the
 * API guide shows and a generated client should send, so array query parameters are republished
 * as the OpenAPI form style.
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

const buildDocument = async (
  options: PublicApiReferenceOptions
): Promise<OpenApiDocument> => {
  const info: NonNullable<OpenAPIGeneratorGenerateOptions["info"]> = {
    description: API_DESCRIPTION,
    // The repository ships no LICENSE file, so the contract does not claim an open licence.
    license: { name: "All rights reserved" },
    title: API_TITLE,
    version: API_VERSION,
  };

  const contact = options.contact ?? DEFAULT_CONTACT;

  info.contact = { email: contact.email, name: contact.name };

  const generateOptions: OpenAPIGeneratorGenerateOptions = {
    components: {
      securitySchemes: {
        bearerToken: {
          bearerFormat: "hkr_...",
          scheme: "bearer",
          type: "http",
        },
      },
    },
    filter: (filterOptions) => isPublicApiProcedure(filterOptions.path),
    info,
    servers: [
      {
        description: "当前站点",
        url: new URL("/api", options.origin).toString(),
      },
    ],
    tags: [...PUBLIC_API_TAGS],
  };

  if (options.guidePath !== undefined) {
    generateOptions.externalDocs = {
      description: "API 使用指南",
      url: new URL(options.guidePath, options.origin).toString(),
    };
  }

  const document = await generator.generate(appRouter, generateOptions);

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

/**
 * One document per configuration, generated once.
 *
 * The document is a function of the router and its route metadata, not of database rows, so a
 * process can keep it for its lifetime: a deploy starts a new process and a dev edit reloads the
 * module, which is also the invalidation story. The origin is part of the key because previews and
 * local runs fall back to the request host when BETTER_AUTH_URL is unset.
 */
const documents = new Map<string, Promise<OpenApiDocument>>();

/** Kept per process: callers pass configuration, and a bounded cache cannot be grown by input. */
const MAX_CACHED_DOCUMENTS = 8;

const openApiDocument = async (
  options: PublicApiReferenceOptions
): Promise<OpenApiDocument> => {
  const key = JSON.stringify([
    options.origin,
    options.guidePath ?? null,
    options.contact?.email ?? null,
    options.contact?.name ?? null,
  ]);

  const cached = documents.get(key);

  if (cached !== undefined) {
    return await cached;
  }

  const document = (async (): Promise<OpenApiDocument> => {
    try {
      return await buildDocument(options);
    } catch (error) {
      // A rejected promise must not poison the cache for the next request.
      documents.delete(key);
      throw error;
    }
  })();

  if (documents.size >= MAX_CACHED_DOCUMENTS) {
    const oldest = documents.keys().next().value;

    if (oldest !== undefined) {
      documents.delete(oldest);
    }
  }

  documents.set(key, document);

  return await document;
};

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** A JavaScript string literal that cannot terminate the surrounding script element. */
const scriptString = (value: string): string =>
  JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");

/**
 * The inline boot script; its hash is derived so the policy cannot drift. It fetches the
 * same-origin document itself and mounts Scalar with that content, removing the fallback only after
 * the mount succeeds: a missing bundle, a failed fetch or a render error leaves the links in place.
 *
 * The reference page is outside the app's theme provider, so it reads the same `next-themes`
 * storage key and forces Scalar into that mode. Without this, Scalar falls back to the
 * operating-system scheme and can render dark on a light site.
 */
const scalarBootScript = (specPath: string): string => `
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
      fetch(${scriptString(specPath)})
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

const scalarContentSecurityPolicy = (specPath: string): string => {
  const bootHash = `sha256-${createHash("sha256")
    .update(scalarBootScript(specPath), "utf-8")
    .digest("base64")}`;

  return [
    "default-src 'self'",
    `script-src 'self' ${SCALAR_SCRIPT_SRC} '${bootHash}'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
};

const referenceHtml = (options: PublicApiReferenceOptions): string => {
  const title = escapeHtml(options.title ?? DEFAULT_REFERENCE_TITLE);

  const guideHref =
    options.guidePath === undefined ? null : escapeHtml(options.guidePath);

  const guide =
    guideHref === null
      ? ""
      : `直接阅读 <a href="${guideHref}">API 使用指南</a>，或`;

  const icon =
    options.iconPath === undefined ? null : escapeHtml(options.iconPath);

  const specHref = escapeHtml(options.specPath);

  return [
    "<!doctype html>",
    '<html lang="zh-CN">',
    "  <head>",
    '    <meta charset="utf-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '    <meta name="color-scheme" content="light dark" />',
    `    <title>${title}</title>`,
    ...(icon === null
      ? []
      : [`    <link rel="icon" href="${icon}" type="image/svg+xml" />`]),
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
    `      <p>交互式参考正在加载。如果长时间没有显示，可以${guide}获取 <a href="${specHref}">OpenAPI 文档</a>。</p>`,
    "    </main>",
    `    <script src="${SCALAR_SCRIPT_SRC}" integrity="${SCALAR_SCRIPT_INTEGRITY}" crossorigin="anonymous" referrerpolicy="no-referrer"></script>`,
    `    <script>${scalarBootScript(options.specPath)}</script>`,
    "  </body>",
    "</html>",
  ].join("\n");
};

/**
 * The document and its reference UI are GET-only and need no database, so they are answered before
 * a session lookup. A HEAD request keeps the headers and drops the body. Relative paths are under
 * the /api prefix: "/" is the reference page, "/spec.json" and "/openapi.json" the same document.
 */
export const publicApiDocumentationResponse = async (
  request: Request,
  relativePath: string,
  options: PublicApiReferenceOptions
): Promise<Response | undefined> => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return undefined;
  }

  const isSpec = isApiSpecPath(relativePath);
  const isDocs = isApiReferencePath(relativePath);

  if (!isSpec && !isDocs) {
    return undefined;
  }

  const document = await openApiDocument(options);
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
  headers.set(
    "content-security-policy",
    scalarContentSecurityPolicy(options.specPath)
  );

  return new Response(
    request.method === "HEAD" ? null : referenceHtml(options),
    { headers }
  );
};
