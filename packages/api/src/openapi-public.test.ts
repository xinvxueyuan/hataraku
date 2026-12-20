import { describe, expect, it } from "vite-plus/test";

import {
  isApiReferencePath,
  isApiSpecPath,
  isNoStorePublicApiPath,
  isPublicApiPath,
  isPublicApiProcedure,
  PUBLIC_API_ROUTES,
  PUBLIC_API_TAGS,
  publicApiCorsHeaders,
  publicRoute,
  writeApiSecurity,
  WRITE_API_ROUTES,
  writeRoute,
} from "#src/openapi-public.ts";
import { isApiScope } from "#src/tokens.ts";

const EXCLUDED_KEYS = [
  "apiTokens.create",
  "apiTokens.list",
  "apiTokens.revoke",
  "posts.adminList",
  "posts.adminStats",
  "posts.byId",
  "posts.remove",
  "content.changelog.adminList",
  "content.changelog.remove",
  "content.micro.adminList",
  "content.micro.publish",
  "content.projects.adminList",
  "content.projects.byId",
  "media.uploads.policy",
  "media.uploads.presign",
  "security.attempts",
  "security.overview",
  "site.updateProfile",
  "todos.create",
  "todos.delete",
  "todos.list",
  "todos.update",
];

const PUBLIC_PATHS = [
  ["/", true],
  ["/spec.json", true],
  ["/openapi.json", true],
  ["/posts", true],
  ["/posts/hello", true],
  ["/posts/hello/adjacent", true],
  ["/posts/hello/related", true],
  ["/posts/hello/other", false],
  ["/albums/hello", true],
  ["/diary", true],
  ["/diary/hello", true],
  ["/diary/hello/other", false],
  ["/todos", false],
  ["/posts/adminList/extra", false],
  ["/auth/sign-in/email", false],
] as const;

const GET_CORS = [
  ["GET", "/posts", { "access-control-allow-origin": "*" }],
  ["HEAD", "/spec.json", { "access-control-allow-origin": "*" }],
  ["GET", "/openapi.json", { "access-control-allow-origin": "*" }],
  ["POST", "/posts", null],
  ["POST", "/posts/adminList", null],
  ["GET", "/auth/sign-in/email", null],
  ["GET", "/rpc/posts/list", null],
  ["OPTIONS", "/todos/list", null],
] as const;

describe("public API contract", () => {
  it("curates exactly the public read procedures", () => {
    expect(PUBLIC_API_ROUTES).toHaveLength(24);
    expect(new Set(PUBLIC_API_ROUTES.map((route) => route.key)).size).toBe(24);
    expect(new Set(PUBLIC_API_ROUTES.map((route) => route.path)).size).toBe(24);
  });

  it("keeps every admin and per-user procedure out", () => {
    const offenders = EXCLUDED_KEYS.filter(
      (key) =>
        PUBLIC_API_ROUTES.some((route) => route.key === key) ||
        isPublicApiProcedure(key.split("."))
    );

    expect(offenders).toStrictEqual([]);
  });

  it("marks every curated procedure public and everything else private", () => {
    const failures = PUBLIC_API_ROUTES.filter((route) => {
      const metadata = publicRoute(route.key);

      return (
        metadata.method !== "GET" ||
        metadata.path !== route.path ||
        metadata.tags.length !== 1 ||
        metadata.tags[0] !== route.tag ||
        !isPublicApiProcedure(route.key.split("."))
      );
    });

    expect(failures).toStrictEqual([]);
    expect(isPublicApiProcedure(["posts", "list"])).toBeTruthy();
    expect(isPublicApiProcedure(["posts", "adminList"])).toBeFalsy();
    expect(isPublicApiProcedure(["health", "extra"])).toBeFalsy();
  });

  it("fails a route key the contract does not define", () => {
    expect(() => publicRoute("posts.missing")).toThrow(
      "Unknown public API route: posts.missing"
    );
  });

  it("describes every tag used by a route", () => {
    const described = new Set(PUBLIC_API_TAGS.map((tag) => tag.name));

    const missing = PUBLIC_API_ROUTES.filter(
      (route) => !described.has(route.tag)
    ).map((route) => route.tag);

    expect(missing).toStrictEqual([]);
    expect(
      PUBLIC_API_TAGS.every((tag) => tag.description.length > 0)
    ).toBeTruthy();
  });

  it.each(PUBLIC_PATHS)("matches %s as public: %s", (path, expected) => {
    expect(isPublicApiPath(path)).toBe(expected);
  });

  it("recognises the document and the reference UI paths", () => {
    expect({
      notReference: isApiReferencePath("/spec.json"),
      notSpec: isApiSpecPath("/posts"),
      reference: ["/", ""].map((path) => isApiReferencePath(path)),
      spec: ["/spec.json", "/openapi.json/"].map((path) => isApiSpecPath(path)),
    }).toStrictEqual({
      notReference: false,
      notSpec: false,
      reference: [true, true],
      spec: [true, true],
    });
  });

  it.each(GET_CORS)("CORS for %s %s", (method, path, expected) => {
    expect(publicApiCorsHeaders(method, path)).toStrictEqual(expected);
  });

  it("documents exactly the token-write procedures", () => {
    expect(WRITE_API_ROUTES).toHaveLength(9);
    expect(new Set(WRITE_API_ROUTES.map((route) => route.key)).size).toBe(9);
    expect(new Set(WRITE_API_ROUTES.map((route) => route.path)).size).toBe(9);

    for (const route of WRITE_API_ROUTES) {
      expect(isPublicApiProcedure(route.key.split("."))).toBeTruthy();

      const metadata = writeRoute(route.key);

      expect(metadata).toMatchObject({
        description: `需要带 \`${route.scope}\` 作用域的 API 令牌。`,
        method: route.method,
        path: route.path,
        summary: route.summary,
        tags: [route.tag],
      });

      expect(isApiScope(route.scope)).toBeTruthy();
    }
  });

  it("publishes the write scope in the security requirement", () => {
    expect(writeApiSecurity("posts:write")).toStrictEqual([
      { bearerToken: ["posts:write"] },
    ]);
  });

  it("rejects an unknown write route key", () => {
    expect(() => writeRoute("posts.missing")).toThrow(
      "Unknown write API route: posts.missing"
    );
  });

  it("does not grant write CORS", () => {
    expect(publicApiCorsHeaders("POST", "/notes")).toBeNull();
    expect(publicApiCorsHeaders("POST", "/posts/1/publish")).toBeNull();
    expect(publicApiCorsHeaders("OPTIONS", "/notes", "POST")).toBeNull();
  });

  it("answers a GET preflight on a public path", () => {
    expect(publicApiCorsHeaders("OPTIONS", "/posts", "GET")).toMatchObject({
      "access-control-allow-methods": "GET, HEAD, OPTIONS",
      "access-control-allow-origin": "*",
    });
  });

  it("marks only the live health probe as no-store", () => {
    expect(isNoStorePublicApiPath("/health")).toBeTruthy();
    expect(isNoStorePublicApiPath("/health/")).toBeTruthy();
    expect(isNoStorePublicApiPath("/posts")).toBeFalsy();
  });

  it("refuses a write preflight even when the path looks public", () => {
    expect(publicApiCorsHeaders("OPTIONS", "/posts", "POST")).toBeNull();
    expect(
      publicApiCorsHeaders("OPTIONS", "/posts/adminList", "POST")
    ).toBeNull();
  });
});
