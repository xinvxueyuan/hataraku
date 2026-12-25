import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";

import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { ORPCError } from "@orpc/client";
import { expect } from "e2e";
import type { Screen } from "e2e";
import { z } from "zod";

import {
  createTodo,
  password,
  promoteTestAccount,
  signUp,
  uniqueEmail,
} from "../support/api.ts";
import { e2eBaseURL } from "../support/server.ts";
import { freshTotp } from "../support/totp.ts";

const visit = async (browser: Browser, path: string) => {
  await browser.goto(path, { waitUntil: "networkidle" });
};

const breadcrumbScope = async (browser: Browser) =>
  await browser.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="面包屑"]');

    if (nav === null) {
      return null;
    }

    const article = document.querySelector("main article");

    return {
      beforeArticle:
        article === null
          ? null
          : nav.compareDocumentPosition(article) ===
            Node.DOCUMENT_POSITION_FOLLOWING,
      insideArticle: nav.closest("article") !== null,
    };
  });

const fetchAboutHtml = async () => {
  const response = await fetch(`${e2eBaseURL}/about`);

  if (!response.ok) {
    throw new Error(`GET /about returned ${String(response.status)}`);
  }

  return await response.text();
};

// `browser.reload()` takes no `waitUntil`, so a reload is a visit to the current URL.
const reload = async (browser: Browser) => {
  await visit(browser, await browser.url());
};

const fetchHtml = async (path: string): Promise<string> => {
  const response = await fetch(`${e2eBaseURL}${path}`);

  return await response.text();
};

const signUpThroughUi = async (browser: Browser, screen: Screen) => {
  await visit(browser, "/login");
  await screen.getByRole("button", { name: "没有账号？注册" }).tap();
  await screen.getByLabel("姓名").fill("Ada");
  const email = uniqueEmail();
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "注册" }).tap();
  await expect(browser).toHaveURL("/settings");
  await promoteTestAccount(email);
};

type SignedUp = Awaited<ReturnType<typeof signUp>>;

const siteName = async (client: SignedUp["client"]) => {
  try {
    const profile = await client.site.profile();

    return profile?.name ?? "玖弦小站";
  } catch (error) {
    if (error instanceof ORPCError && error.code === "NOT_FOUND") {
      return "玖弦小站";
    }

    throw error;
  }
};

type UpdateProfileInput = Parameters<
  SignedUp["client"]["site"]["updateProfile"]
>[0];

const includesText = (text: string, value: string): boolean =>
  text.includes(value);

const EMPTY_HERO: UpdateProfileInput["hero"] = {
  badge: "",
  cta: "",
  ctaHref: "",
  description: "",
  meta: "",
  title: "",
};

const PROFILE_BASE: Omit<UpdateProfileInput, "hero"> = {
  analytics: {
    enabled: false,
    provider: "none",
    respectDnt: true,
    scriptSrc: "",
    siteId: "",
  },
  author: "",
  avatarUrl: "",
  description: "",
  email: "",
  name: "E2E 站点",
  nameEn: "",
  social: {},
  tagline: "",
};

const profileInput = (
  hero: UpdateProfileInput["hero"]
): UpdateProfileInput => ({ ...PROFILE_BASE, hero });

test("the home page reports the API as connected", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/");

  await expect(screen.getByText("已连接")).toBeVisible();
});

test("public pages carry the baseline security headers", async () => {
  const response = await fetch(`${e2eBaseURL}/`);
  const html = await response.text();
  const policy = response.headers.get("content-security-policy") ?? "";
  const nonce = /'nonce-(?<nonce>[^']+)'/u.exec(policy)?.groups?.nonce;

  expect(response.headers.get("cross-origin-opener-policy")).toBe(
    "same-origin"
  );
  expect(response.headers.get("cross-origin-resource-policy")).toBe(
    "same-origin"
  );
  expect(response.headers.get("origin-agent-cluster")).toBe("?1");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(response.headers.get("x-frame-options")).toBe("DENY");
  expect(response.headers.get("x-permitted-cross-domain-policies")).toBe(
    "none"
  );
  expect(response.headers.get("referrer-policy")).toBe(
    "strict-origin-when-cross-origin"
  );
  expect(response.headers.get("permissions-policy")).toBe(
    "camera=(), geolocation=(), microphone=(), payment=(), usb=()"
  );
  expect(policy).toContain("object-src 'none'");
  expect(policy).toContain("script-src 'self' 'nonce-");
  expect(policy).not.toContain("upgrade-insecure-requests");

  const scriptSources =
    policy
      .split("; ")
      .find((directive) => directive.startsWith("script-src ")) ?? "";

  const externalScriptSources = scriptSources
    .split(" ")
    .filter((token) => token.startsWith("https:"));

  expect(scriptSources.split(" ")).not.toContain("https:");
  expect(externalScriptSources).toEqual(
    externalScriptSources.filter(
      (source) => source === "https://challenges.cloudflare.com"
    )
  );
  expect(nonce).toBeDefined();
  expect(response.headers.get("x-powered-by")).toBeNull();

  const second = await fetch(`${e2eBaseURL}/`);
  await second.arrayBuffer();

  expect(second.headers.get("content-security-policy")).not.toBe(policy);

  const documents = await Promise.all(
    ["/", "/docs"].map(async (path) => {
      const page = await fetch(`${e2eBaseURL}${path}`);
      const pagePolicy = page.headers.get("content-security-policy") ?? "";

      return {
        html: await page.text(),
        nonce: /'nonce-(?<nonce>[^']+)'/u.exec(pagePolicy)?.groups?.nonce,
        path,
      };
    })
  );

  for (const { html: document, nonce: documentNonce, path } of documents) {
    expect({ nonce: documentNonce, path }).toEqual({
      nonce: expect.any(String),
      path,
    });

    const tags = [...document.matchAll(/<script\b[^>]*>/giu)].map(
      (match) => match[0]
    );

    const scripts = tags.map((tag) => ({
      inline: !/\bsrc=/iu.test(tag),
      nonce: /\bnonce="(?<nonce>[^"]+)"/iu.exec(tag)?.groups?.nonce,
    }));

    expect({
      inlineWithoutNonce: scripts.filter(
        (script) => script.inline && script.nonce !== documentNonce
      ).length,
      path,
    }).toEqual({ inlineWithoutNonce: 0, path });
    expect({
      mismatchedNonce: scripts.filter(
        (script) => script.nonce !== undefined && script.nonce !== documentNonce
      ).length,
      path,
    }).toEqual({ mismatchedNonce: 0, path });
  }

  expect(html).toContain(`nonce="${nonce ?? ""}"`);
});

test("key templates do not overflow at responsive breakpoints", async ({
  browser,
}) => {
  const failures: {
    clientWidth: number;
    path: string;
    scrollWidth: number;
    width: number;
  }[] = [];

  /* oxlint-disable no-await-in-loop -- each viewport and page pair needs the previous load to settle */
  for (const width of [320, 375, 768, 1024, 1280]) {
    await browser.setViewport({ height: 900, width });

    for (const path of [
      "/",
      "/blog",
      "/blog/archive",
      "/blog/taxonomy",
      "/docs",
      "/docs/api",
      "/docs/getting-started",
      "/projects",
      "/albums",
      "/toolbox",
      "/about",
      "/search",
      "/notes",
      "/changelog",
      "/login",
    ]) {
      await browser.goto(path, { waitUntil: "networkidle" });

      const metrics = await browser.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));

      if (metrics.scrollWidth > metrics.clientWidth) {
        failures.push({ ...metrics, path, width });
      }
    }
  }
  /* oxlint-enable no-await-in-loop */

  expect(failures).toEqual([]);
});

test("the legacy favicon request serves the site icon", async () => {
  const response = await fetch(`${e2eBaseURL}/favicon.ico`);

  await response.arrayBuffer();

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/svg+xml");
  expect(response.headers.get("cache-control")).toContain("max-age=604800");
});

test("discovery assets carry explicit cache policy", async () => {
  const iconPaths = [
    "/icon.svg",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-maskable-512.png",
    "/apple-icon.png",
  ];

  const discoveryPaths = [
    "/manifest.webmanifest",
    "/sitemap.xml",
    "/robots.txt",
  ];

  const results = await Promise.all(
    [...iconPaths, ...discoveryPaths].map(async (path) => {
      const response = await fetch(`${e2eBaseURL}${path}`);

      await response.arrayBuffer();

      return {
        cache: response.headers.get("cache-control") ?? "",
        path,
        status: response.status,
      };
    })
  );

  for (const { cache, path, status } of results) {
    expect(status).toBe(200);

    expect(cache).toContain(
      iconPaths.includes(path) ? "max-age=604800" : "s-maxage=3600"
    );
  }
});

test("the API reference pins and verifies its browser bundle", async () => {
  const response = await fetch(`${e2eBaseURL}/api`);
  const html = await response.text();

  expect(response.status).toBe(200);
  expect(html).toContain(
    "@scalar/api-reference@1.88.0/dist/browser/standalone.js"
  );
  expect(html).toMatch(/integrity="sha384-[A-Za-z0-9+/=]+"/u);
  expect(html).toContain('crossorigin="anonymous"');
  expect(html).not.toContain('cdn.jsdelivr.net/npm/@scalar/api-reference"></');
});

test("the API reference page falls back to documentation links", async () => {
  const response = await fetch(`${e2eBaseURL}/api`);
  const html = await response.text();

  expect(response.status).toBe(200);
  expect(html).toContain('href="/docs/api"');
  expect(html).toContain('href="/api/openapi.json"');
  expect(html).toContain('rel="icon" href="/icon.svg"');
});

test("the API reference follows the site theme without third-party chrome", async () => {
  const response = await fetch(`${e2eBaseURL}/api`);
  const html = await response.text();

  expect(response.status).toBe(200);
  // The page is outside Next's provider tree, so it reads the theme key the app writes.
  expect(html).toContain('localStorage.getItem("theme")');
  expect(html).toContain('forceDarkModeState: dark ? "dark" : "light"');
  expect(html).toContain("hideDarkModeToggle: true");
  expect(html).toContain('showDeveloperTools: "never"');
  expect(html).toContain("telemetry: false");
  expect(html).toContain('<meta name="color-scheme" content="light dark" />');
});

test("the API reference serves a hashed CSP for its boot script", async () => {
  const response = await fetch(`${e2eBaseURL}/api`);
  const html = await response.text();
  const csp = response.headers.get("content-security-policy") ?? "";

  const start = html.lastIndexOf("<script>");
  const bootStart = start + "<script>".length;
  const bootEnd = html.indexOf("</script>", bootStart);

  const boot =
    start === -1 || bootEnd === -1 ? "" : html.slice(bootStart, bootEnd);

  const hash = `sha256-${createHash("sha256").update(boot, "utf-8").digest("base64")}`;

  const scriptSrc =
    /(?:^|; )script-src (?<value>[^;]+)/u.exec(csp)?.groups?.value ?? "";

  expect(scriptSrc).toBe(
    `'self' https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.88.0/dist/browser/standalone.js '${hash}'`
  );
  expect(csp).toContain("frame-ancestors 'none'");
});

test("the change-password redirect stays on the public origin", async () => {
  const response = await fetch(`${e2eBaseURL}/.well-known/change-password`, {
    redirect: "manual",
  });

  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(
    `${e2eBaseURL}/settings/password`
  );
});

test("the settings root redirects to the dashboard", async () => {
  const { cookie } = await signUp();

  const response = await fetch(`${e2eBaseURL}/settings`, {
    headers: { cookie },
    redirect: "manual",
  });

  expect(response.status).toBe(307);
  const location = new URL(response.headers.get("location") ?? "/", e2eBaseURL);

  expect(location.origin).toBe(new URL(e2eBaseURL).origin);
  expect(location.pathname).toBe("/settings/admin");
});

test("the settings root sends visitors without a session to login first", async () => {
  const response = await fetch(`${e2eBaseURL}/settings`, {
    redirect: "manual",
  });

  expect(response.status).toBe(307);
  const location = new URL(response.headers.get("location") ?? "/", e2eBaseURL);

  expect(location.origin).toBe(new URL(e2eBaseURL).origin);
  expect(location.pathname).toBe("/login");
  expect(location.searchParams.get("redirect")).toBe("/settings");
});

test("the writing desk overview links every settings section in the sidebar", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin");

  const links = await browser.evaluate(() => ({
    nav: [
      ...new Set(
        [
          ...document.querySelectorAll<HTMLAnchorElement>(
            'nav[aria-label="设置"] a'
          ),
        ]
          .flatMap((link) => {
            const href = link.getAttribute("href");

            return href === null ? [] : [href];
          })
          .toSorted()
      ),
    ],
    overview: [
      ...document.querySelectorAll<HTMLAnchorElement>(
        '[data-slot="admin-index"] a'
      ),
    ]
      .flatMap((link) => {
        const href = link.getAttribute("href");

        return href === null ? [] : [href];
      })
      .toSorted(),
  }));

  expect(links.overview).toEqual(
    links.nav.filter((href) => href !== "/settings/admin")
  );
  expect(links.overview).toContain("/settings/api");
});

test("the OpenAPI document publishes the token-write contract", async () => {
  const response = await fetch(`${e2eBaseURL}/api/openapi.json`);
  const payload: unknown = await response.json();

  const operationSchema = z.object({
    security: z.array(z.record(z.string(), z.array(z.string()))).optional(),
  });

  const document = z
    .object({
      components: z.object({
        securitySchemes: z.record(z.string(), z.unknown()),
      }),
      paths: z.record(z.string(), z.record(z.string(), operationSchema)),
    })
    .parse(payload);

  const writes = [
    ["/posts", "post"],
    ["/posts/{id}", "patch"],
    ["/posts/{id}/publish", "post"],
    ["/posts/{id}/unpublish", "post"],
    ["/notes", "post"],
    ["/notes/{id}", "patch"],
    ["/projects", "post"],
    ["/projects/{id}", "patch"],
    ["/changelog", "post"],
  ] as const;

  expect(response.status).toBe(200);
  expect(document.components.securitySchemes.bearerToken).toBeDefined();
  expect(
    writes.flatMap(([path, method]) => {
      const operation = document.paths[path]?.[method];

      const secured =
        operation?.security?.some(
          (requirement) => requirement.bearerToken !== undefined
        ) ?? false;

      return secured ? [] : [{ method, path }];
    })
  ).toEqual([]);
});

test("the OpenAPI document publishes the scope each write requires", async () => {
  const response = await fetch(`${e2eBaseURL}/api/openapi.json`);
  expect(response.status).toBe(200);

  const payload: unknown = await response.json();

  const operationSchema = z.object({
    description: z.string().optional(),
    security: z.array(z.record(z.string(), z.array(z.string()))).optional(),
  });

  const document = z
    .object({
      paths: z.record(z.string(), z.record(z.string(), operationSchema)),
    })
    .parse(payload);

  const writes = [
    ["/posts", "post", "posts:write"],
    ["/posts/{id}", "patch", "posts:write"],
    ["/posts/{id}/publish", "post", "posts:write"],
    ["/posts/{id}/unpublish", "post", "posts:write"],
    ["/notes", "post", "notes:write"],
    ["/notes/{id}", "patch", "notes:write"],
    ["/projects", "post", "projects:write"],
    ["/projects/{id}", "patch", "projects:write"],
    ["/changelog", "post", "changelog:write"],
  ] as const;

  expect(
    writes.flatMap(([path, method, scope]) => {
      const operation = document.paths[path]?.[method];

      const scopes = (operation?.security ?? []).flatMap(
        (requirement) => requirement.bearerToken ?? []
      );

      return scopes.includes(scope) &&
        (operation?.description?.includes(scope) ?? false)
        ? []
        : [{ method, path, scope }];
    })
  ).toEqual([]);
});

test("the API guide lists every operation the OpenAPI document publishes", async () => {
  const response = await fetch(`${e2eBaseURL}/api/openapi.json`);
  expect(response.status).toBe(200);

  const payload: unknown = await response.json();

  const document = z
    .object({
      paths: z.record(z.string(), z.record(z.string(), z.unknown())),
    })
    .parse(payload);

  const methods = new Set(["get", "post", "patch", "put", "delete"]);

  const operations = Object.entries(document.paths).flatMap(([path, item]) =>
    Object.keys(item)
      .filter((method) => methods.has(method))
      .map((method) => ({ method, path: `/api${path}` }))
  );

  const html = await fetchHtml("/docs/api");

  const missing = operations.filter(({ method, path }) =>
    method === "get"
      ? !html.includes(path)
      : !html.includes(`${method.toUpperCase()} ${path}`)
  );

  expect(operations.length).toBeGreaterThan(0);
  expect(missing).toEqual([]);
});

test("the standalone API mirrors the public CORS contract", async () => {
  const apiOrigin = new URL(e2eBaseURL);

  apiOrigin.port = String(Number(apiOrigin.port) + 1);

  const read = await fetch(`${apiOrigin.origin}/api/posts?page=1&pageSize=1`, {
    headers: { origin: "https://example.com" },
  });

  await read.arrayBuffer();

  expect(read.status).toBe(200);
  expect(read.headers.get("access-control-allow-origin")).toBe("*");

  const preflight = await fetch(`${apiOrigin.origin}/api/posts`, {
    headers: {
      "access-control-request-method": "GET",
      origin: "https://example.com",
    },
    method: "OPTIONS",
  });

  await preflight.arrayBuffer();

  expect(preflight.status).toBe(204);
  expect(preflight.headers.get("access-control-allow-origin")).toBe("*");

  const writePreflight = await fetch(`${apiOrigin.origin}/api/posts`, {
    headers: {
      "access-control-request-method": "POST",
      origin: "https://example.com",
    },
    method: "OPTIONS",
  });

  await writePreflight.arrayBuffer();

  expect(writePreflight.headers.get("access-control-allow-origin")).toBeNull();
});

test("public API inputs reject NUL bytes with BAD_REQUEST", async () => {
  const query = await fetch(`${e2eBaseURL}/api/posts?categorySlug=%00`);
  const path = await fetch(`${e2eBaseURL}/api/posts/%00`);

  expect(query.status).toBe(400);
  expect(path.status).toBe(400);
});

test("a malformed content segment answers 404 instead of an error", async () => {
  const paths = [
    "/blog/%00",
    "/notes/%00",
    "/diary/%00",
    "/projects/%00",
    "/albums/%00",
  ];

  const statuses = await Promise.all(
    paths.map(async (path) => {
      const response = await fetch(`${e2eBaseURL}${path}`);
      const html = await response.text();

      return {
        noindex: /name="robots" content="[^"]*noindex/u.test(html),
        path,
        status: response.status,
      };
    })
  );

  expect(statuses).toEqual(
    paths.map((path) => ({ noindex: true, path, status: 404 }))
  );
});

test("the standalone API publishes the same public contract as the web app", async () => {
  const standalone = new URL(e2eBaseURL);

  standalone.port = String(Number(standalone.port) + 1);

  const [webResponse, standaloneResponse] = await Promise.all([
    fetch(`${e2eBaseURL}/api/openapi.json`),
    fetch(`${standalone.origin}/api/spec.json`),
  ]);

  expect(webResponse.status).toBe(200);
  expect(standaloneResponse.status).toBe(200);

  const operationSchema = z.object({
    security: z.array(z.record(z.string(), z.array(z.string()))).optional(),
  });

  const documentSchema = z.object({
    components: z.object({
      securitySchemes: z.record(z.string(), z.unknown()),
    }),
    externalDocs: z.object({ url: z.string() }).optional(),
    info: z.record(z.string(), z.unknown()),
    paths: z.record(z.string(), z.record(z.string(), operationSchema)),
    servers: z.array(z.object({ url: z.string() })),
  });

  const web = documentSchema.parse(await webResponse.json());
  const mirror = documentSchema.parse(await standaloneResponse.json());

  const writesOf = (document: typeof web) =>
    Object.entries(document.paths)
      .flatMap(([path, item]) =>
        ["post", "patch"].flatMap((method) =>
          item[method]?.security === undefined
            ? []
            : [{ method, path, security: item[method]?.security }]
        )
      )
      .toSorted((left, right) =>
        `${left.method} ${left.path}`.localeCompare(
          `${right.method} ${right.path}`
        )
      );

  expect(Object.keys(mirror.paths).toSorted()).toEqual(
    Object.keys(web.paths).toSorted()
  );
  expect(mirror.components.securitySchemes).toEqual(
    web.components.securitySchemes
  );
  expect(writesOf(mirror)).toEqual(writesOf(web));
  expect(mirror.info).toEqual(web.info);
  // Each deployment documents its own address; the two origins differ in this stack.
  expect(web.servers[0]?.url).toBe(`${e2eBaseURL}/api`);
  expect(mirror.servers[0]?.url).toBe(`${standalone.origin}/api`);
  // Only the guide link differs: the standalone deployment serves no /docs/api page.
  expect(web.externalDocs?.url).toBe(`${e2eBaseURL}/docs/api`);
  expect(mirror.externalDocs).toBeUndefined();

  const reference = await fetch(`${standalone.origin}/api`);

  expect(reference.status).toBe(200);
  expect(reference.headers.get("content-security-policy")).toContain(
    "default-src 'self'"
  );

  const html = await reference.text();

  expect(html).toContain(`fetch("/api/spec.json")`);
  expect(html).not.toContain("/docs/api");
});

test("public API HEAD and trailing slash requests carry CORS", async () => {
  const webOrigin = e2eBaseURL;
  const standalone = new URL(e2eBaseURL);

  standalone.port = String(Number(standalone.port) + 1);

  await Promise.all(
    [
      { origin: webOrigin, spec: "/api/openapi.json/" },
      { origin: standalone.origin, spec: "/api/spec.json/" },
    ].map(async ({ origin, spec }) => {
      const head = await fetch(`${origin}/api/posts?page=1&pageSize=1`, {
        headers: { origin: "https://example.com" },
        method: "HEAD",
      });

      expect(head.status).toBe(200);
      expect(head.headers.get("access-control-allow-origin")).toBe("*");

      const reads = await Promise.all(
        ["/api/posts/?page=1&pageSize=1", spec].map(async (path) => {
          const response = await fetch(`${origin}${path}`, {
            headers: { origin: "https://example.com" },
            redirect: "manual",
          });

          await response.arrayBuffer();

          return response;
        })
      );

      for (const response of reads) {
        expect(response.status).toBe(200);
        expect(response.headers.get("access-control-allow-origin")).toBe("*");
      }

      const preflight = await fetch(`${origin}/api/posts/`, {
        headers: {
          "access-control-request-method": "GET",
          origin: "https://example.com",
        },
        method: "OPTIONS",
      });

      expect(preflight.status).toBe(204);
      expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
    })
  );
});

test("non-API pages keep the default trailing slash redirect", async () => {
  const response = await fetch(`${e2eBaseURL}/about/`, {
    redirect: "manual",
  });

  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toMatch(/\/about$/u);
});

test("the post tag filter accepts scalar and repeated values", async () => {
  const [single, repeated, documentResponse] = await Promise.all([
    fetch(`${e2eBaseURL}/api/posts?page=1&pageSize=3&tagSlugs=git`),
    fetch(
      `${e2eBaseURL}/api/posts?page=1&pageSize=3&tagSlugs=git&tagSlugs=windows`
    ),
    fetch(`${e2eBaseURL}/api/openapi.json`),
  ]);

  expect(single.status).toBe(200);
  expect(repeated.status).toBe(200);

  const document = z
    .object({
      paths: z.record(
        z.string(),
        z.object({
          get: z
            .object({
              parameters: z
                .array(
                  z.object({
                    explode: z.boolean().optional(),
                    name: z.string(),
                    schema: z.object({ type: z.string() }),
                    style: z.string().optional(),
                  })
                )
                .optional(),
            })
            .optional(),
        })
      ),
    })
    .parse(await documentResponse.json());

  const parameter = document.paths["/posts"]?.get?.parameters?.find(
    (item) => item.name === "tagSlugs"
  );

  expect(parameter?.style).toBe("form");
  expect(parameter?.explode).toBe(true);
  expect(parameter?.schema.type).toBe("array");
});

test("non-public API and RPC responses are not cacheable", async () => {
  const api = await fetch(`${e2eBaseURL}/api/does-not-exist`);
  const rpc = await fetch(`${e2eBaseURL}/rpc/does-not-exist`);
  const health = await fetch(`${e2eBaseURL}/api/health`);

  await Promise.all([
    api.arrayBuffer(),
    rpc.arrayBuffer(),
    health.arrayBuffer(),
  ]);

  expect(api.status).toBe(404);
  expect(api.headers.get("cache-control")).toBe("no-store");
  expect(rpc.status).toBe(404);
  expect(rpc.headers.get("cache-control")).toBe("no-store");
  expect(health.status).toBe(200);
  expect(health.headers.get("cache-control")).toBe("no-store");
});

test("auth pages are not indexable", async () => {
  const response = await fetch(`${e2eBaseURL}/login`);
  const html = await response.text();

  expect(html).toMatch(/name="robots" content="[^"]*noindex/u);
});

test("the standalone captcha page is not indexable", async () => {
  const response = await fetch(`${e2eBaseURL}/turnstile`);
  const html = await response.text();

  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
  expect(html).toMatch(/name="robots" content="[^"]*noindex/u);
  expect(html).toContain("人机验证");
  // The verification document does not load the application shell.
  expect(html).not.toContain("主导航");
  expect(html).not.toContain("/_next/static/");

  const robotsResponse = await fetch(`${e2eBaseURL}/robots.txt`);
  const robots = await robotsResponse.text();

  expect(robots).toContain("Disallow: /turnstile");
});

test("the standalone captcha page has a least-privilege policy", async () => {
  const response = await fetch(`${e2eBaseURL}/turnstile`);
  const policy = response.headers.get("content-security-policy") ?? "";

  await response.arrayBuffer();

  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain("script-src https://challenges.cloudflare.com");
  expect(policy).toContain("script-src-attr 'none'");
  expect(policy).not.toContain("unsafe-eval");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
});

test("missing content returns 404 and is not indexable", async () => {
  const unmatched = await fetch(`${e2eBaseURL}/this-page-does-not-exist`);

  expect(unmatched.status).toBe(404);

  const missingDoc = await fetch(`${e2eBaseURL}/docs/does-not-exist`);

  expect(missingDoc.status).toBe(404);

  const pages = await Promise.all(
    [
      "/blog/does-not-exist",
      "/notes/does-not-exist",
      "/diary/does-not-exist",
      "/projects/does-not-exist",
      "/albums/does-not-exist",
      "/blog/taxonomy/category/does-not-exist",
      "/blog/taxonomy/tag/does-not-exist",
    ].map(async (path) => {
      const response = await fetch(`${e2eBaseURL}${path}`);

      return { html: await response.text(), path, status: response.status };
    })
  );

  expect(
    pages
      .filter(({ status }) => status !== 404)
      .map(({ path, status }) => ({ path, status }))
  ).toEqual([]);

  for (const { path, status, html } of pages) {
    expect({ path, status }).toEqual({ path, status: 404 });
    expect(html).toMatch(/name="robots" content="[^"]*noindex/u);
  }
});

test("an empty taxonomy page is not indexable", async () => {
  const { client } = await signUp();
  const tag = `empty-${Date.now()}`;

  await client.posts.create({
    bodyMd: "这是一篇草稿，公开标签页应当为空。",
    status: "draft",
    tagSlugs: [tag],
    title: "草稿文章",
  });

  const response = await fetch(`${e2eBaseURL}/blog/taxonomy/tag/${tag}`);
  const html = await response.text();

  expect(response.status).toBe(200);
  expect(html).toMatch(/name="robots" content="[^"]*noindex/u);
});

test("security.txt names a contact and the well-known change-password route redirects", async () => {
  const securityUrl = `${e2eBaseURL}/.well-known/security.txt`;
  const security = await fetch(securityUrl);
  const text = await security.text();

  expect(security.status).toBe(200);
  expect(text).toContain("Contact: mailto:");
  expect(text).toContain(`Canonical: ${e2eBaseURL}/.well-known/security.txt`);
  expect(text).toMatch(/Expires: \d{4}-\d{2}-\d{2}T00:00:00\.000Z/u);

  const etag = security.headers.get("etag");

  expect(etag).toBeTruthy();

  const cached = await fetch(securityUrl, {
    headers: { "if-none-match": etag ?? "" },
  });

  expect(cached.status).toBe(304);
  expect(cached.headers.get("etag")).toBe(etag);

  const changePassword = await fetch(
    `${e2eBaseURL}/.well-known/change-password`,
    { redirect: "manual" }
  );

  expect(changePassword.status).toBe(308);
  expect(changePassword.headers.get("location")).toBe(
    `${e2eBaseURL}/settings/password`
  );
});

test("the JSON feed is discoverable and well formed", async () => {
  const response = await fetch(`${e2eBaseURL}/feed.json`);
  const payload: unknown = await response.json();

  const feed = z
    .object({
      feed_url: z.string(),
      icon: z.string(),
      items: z.array(z.object({ title: z.string(), url: z.string() })),
      version: z.literal("https://jsonfeed.org/version/1.1"),
    })
    .parse(payload);

  expect(response.headers.get("content-type")).toContain(
    "application/feed+json"
  );
  expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
  expect(feed.feed_url).toBe(`${e2eBaseURL}/feed.json`);
  expect(feed.icon).toBe(`${e2eBaseURL}/icons/icon-512.png`);
  expect(Array.isArray(feed.items)).toBeTruthy();
});

test("feeds answer conditional requests with 304", async () => {
  const first = await fetch(`${e2eBaseURL}/rss.xml`);
  const etag = first.headers.get("etag");

  expect(etag).toBeTruthy();
  await first.arrayBuffer();

  const second = await fetch(`${e2eBaseURL}/rss.xml`, {
    headers: { "if-none-match": etag ?? "" },
  });

  expect(second.status).toBe(304);
  expect(second.headers.get("etag")).toBe(etag);
  expect(await second.text()).toBe("");
});

test("robots.txt names the host and sitemap", async () => {
  const response = await fetch(`${e2eBaseURL}/robots.txt`);
  const text = await response.text();
  const { host } = new URL(e2eBaseURL);

  expect(response.headers.get("content-type")).toContain("text/plain");
  expect(text).toContain(`Host: ${host}`);
  expect(text).toContain(`Sitemap: ${e2eBaseURL}/sitemap.xml`);
  expect(text).toContain("Disallow: /forgot-password");
  expect(text).toContain("Disallow: /reset-password");
  expect(text).toContain("Disallow: /settings");
  expect(text).toContain("Disallow: /api/auth");
});

test("the XML feeds carry rendered article HTML", async () => {
  const { client } = await signUp();
  const title = `feed html ${Date.now()}`;

  await client.posts.create({
    bodyMd:
      "    const x = 1;\n\n**粗体** 与 `code_identifier`。[站内](/blog/archive) [相对](../about?feed=1)\n\n:::note 提示标题\n提示内容\n:::",
    publishedAt: "2026-12-15",
    status: "published",
    title,
  });

  const [rssResponse, atomResponse] = await Promise.all([
    fetch(`${e2eBaseURL}/rss.xml`),
    fetch(`${e2eBaseURL}/atom.xml`),
  ]);

  const [rss, atom] = await Promise.all([
    rssResponse.text(),
    atomResponse.text(),
  ]);

  const rssItem = rss.slice(rss.indexOf(title));
  const atomItem = atom.slice(atom.indexOf(title));

  expect({
    atomHtml: includesText(atomItem, 'type="html"'),
    atomStrong: includesText(atomItem, "&lt;strong&gt;粗体&lt;/strong&gt;"),
    bareRelative: includesText(rssItem, `${e2eBaseURL}/about?feed=1`),
    blockquote: includesText(rssItem, "&lt;blockquote&gt;"),
    body: includesText(rssItem, "提示内容"),
    code: includesText(rssItem, "&lt;code&gt;code_identifier&lt;/code&gt;"),
    indentedCode: includesText(rssItem, "const x = 1;"),
    rawMarkdown: includesText(rssItem, "**粗体**"),
    relativeLink: includesText(rssItem, `${e2eBaseURL}/blog/archive`),
    title: includesText(rssItem, "提示标题"),
  }).toEqual({
    atomHtml: true,
    atomStrong: true,
    bareRelative: true,
    blockquote: true,
    body: true,
    code: true,
    indentedCode: true,
    rawMarkdown: false,
    relativeLink: true,
    title: true,
  });
});

test("the XML feeds are well-formed and typed", async ({ browser }) => {
  const { client } = await signUp();
  const title = `xml structure ${Date.now()}`;

  await client.posts.create({
    bodyMd: "用于验证 XML feed 结构：A & B < C，[查询](/search?q=a&b=1)。",
    publishedAt: "2026-12-15",
    status: "published",
    title,
  });
  await browser.goto("/");

  const result = await browser.evaluate(async (wantedTitle) => {
    const rssResponse = await fetch("/rss.xml");
    const atomResponse = await fetch("/atom.xml");
    const rssText = await rssResponse.text();
    const atomText = await atomResponse.text();

    const rssDocument = new DOMParser().parseFromString(
      rssText,
      "application/xml"
    );

    const atomDocument = new DOMParser().parseFromString(
      atomText,
      "application/xml"
    );

    const rss =
      rssDocument.querySelector("parsererror") === null ? rssDocument : null;

    const atom =
      atomDocument.querySelector("parsererror") === null ? atomDocument : null;

    const rssItem = [...(rss?.getElementsByTagName("item") ?? [])].find(
      (item) => item.querySelectorAll("title")[0]?.textContent === wantedTitle
    );

    const atomEntry = [...(atom?.getElementsByTagName("entry") ?? [])].find(
      (entry) => entry.querySelectorAll("title")[0]?.textContent === wantedTitle
    );

    const rssContent = rssItem
      ?.getElementsByTagName("content:encoded")[0]
      ?.textContent?.trim();

    const atomContent = atomEntry
      ?.getElementsByTagName("content")[0]
      ?.textContent?.trim();

    return {
      atomHtml:
        atomEntry?.getElementsByTagName("content")[0]?.getAttribute("type") ===
        "html",
      atomHtmlContent: atomContent?.startsWith("<") ?? false,
      atomMatched: atomEntry !== undefined,
      atomWellFormed: atom !== null,
      rssHtml: rssContent?.startsWith("<") ?? false,
      rssMatched: rssItem !== undefined,
      rssWellFormed: rss !== null,
    };
  }, title);

  expect(result).toEqual({
    atomHtml: true,
    atomHtmlContent: true,
    atomMatched: true,
    atomWellFormed: true,
    rssHtml: true,
    rssMatched: true,
    rssWellFormed: true,
  });

  const icons = await browser.evaluate(async () => {
    const rssResponse = await fetch("/rss.xml");
    const atomResponse = await fetch("/atom.xml");
    const rssText = await rssResponse.text();
    const atomText = await atomResponse.text();
    const rss = new DOMParser().parseFromString(rssText, "application/xml");
    const atom = new DOMParser().parseFromString(atomText, "application/xml");

    return {
      atomIcon: atom.querySelectorAll("icon")[0]?.textContent ?? null,
      rssIcon:
        rss.querySelectorAll("image")[0]?.getElementsByTagName("url")[0]
          ?.textContent ?? null,
    };
  });

  expect(icons).toEqual({
    atomIcon: `${e2eBaseURL}/icons/icon-144.png`,
    rssIcon: `${e2eBaseURL}/icons/icon-144.png`,
  });

  const iconResponse = await fetch(`${e2eBaseURL}/icons/icon-144.png`);
  const iconBytes = await iconResponse.arrayBuffer();
  const iconView = new DataView(iconBytes);

  expect({
    contentType: iconResponse.headers.get("content-type"),
    height: iconView.getUint32(20),
    status: iconResponse.status,
    width: iconView.getUint32(16),
  }).toEqual({
    contentType: "image/png",
    height: 144,
    status: 200,
    width: 144,
  });
});

test("the OpenSearch descriptor advertises the site search", async () => {
  const response = await fetch(`${e2eBaseURL}/opensearch.xml`);
  const xml = await response.text();
  const homeResponse = await fetch(`${e2eBaseURL}/`);
  const home = await homeResponse.text();

  expect(response.headers.get("content-type")).toContain(
    "application/opensearchdescription+xml"
  );
  expect(xml).toContain("<ShortName>");
  expect(xml).toContain("/search?q={searchTerms}");
  expect(xml).toContain("/opensearch/suggestions?q={searchTerms}");
  expect(home).toContain("opensearchdescription+xml");
});

test("pages that set a canonical still advertise the site feeds", async () => {
  const { client } = await signUp();

  const post = await client.posts.create({
    bodyMd: "这篇文章用来验证文章页仍能发现站点的订阅源。",
    publishedAt: "2020-01-01",
    status: "published",
    title: "订阅源发现用例",
  });

  const pages = [
    { canonical: "/about", path: "/about" },
    {
      canonical: `/blog/${post.slug ?? String(post.id)}`,
      path: `/blog/${post.slug ?? String(post.id)}`,
    },
  ];

  const feeds = [
    ["application/atom+xml", "/atom.xml"],
    ["application/feed+json", "/feed.json"],
    ["application/opensearchdescription+xml", "/opensearch.xml"],
    ["application/rss+xml", "/rss.xml"],
  ] as const;

  const fetched = await Promise.all(
    pages.map(async (page) => {
      const response = await fetch(`${e2eBaseURL}${page.path}`);

      return { ...page, html: await response.text() };
    })
  );

  const results = fetched.map(({ canonical, html, path }) => ({
    missing: [
      ...feeds.flatMap(([type, href]) =>
        html.includes(
          `rel="alternate" type="${type}" href="${e2eBaseURL}${href}"`
        )
          ? []
          : [`${type} ${href}`]
      ),
      ...(html.includes(`rel="canonical" href="${e2eBaseURL}${canonical}"`)
        ? []
        : ["canonical"]),
    ],
    path,
  }));

  expect(results).toEqual(pages.map(({ path }) => ({ missing: [], path })));
});

test("the home page uses the origin as its canonical and one description", async () => {
  const html = await fetchHtml("/");

  const canonical =
    /<link rel="canonical" href="(?<value>[^"]+)"\s*\/?>/u.exec(html)?.groups
      ?.value ?? "";

  const ogUrl =
    /<meta property="og:url" content="(?<value>[^"]+)"\s*\/?>/u.exec(html)
      ?.groups?.value ?? "";

  const description =
    /<meta name="description" content="(?<value>[^"]+)"\s*\/?>/u.exec(html)
      ?.groups?.value ?? "";

  const ogDescription =
    /<meta property="og:description" content="(?<value>[^"]+)"\s*\/?>/u.exec(
      html
    )?.groups?.value ?? "";

  const twitterDescription =
    /<meta name="twitter:description" content="(?<value>[^"]+)"\s*\/?>/u.exec(
      html
    )?.groups?.value ?? "";

  expect(canonical).toBe(e2eBaseURL);
  expect(ogUrl).toBe(canonical);
  expect(description).not.toBe("");
  expect(ogDescription).toBe(description);
  expect(twitterDescription).toBe(description);
});

test("social card images carry alt text on the site and an article", async () => {
  const results = await Promise.all(
    ["/", "/blog/40"].map(async (path) => {
      const html = await fetchHtml(path);

      return {
        ogAlt:
          /<meta property="og:image:alt" content="(?<value>[^"]+)"\s*\/?>/u.exec(
            html
          )?.groups?.value ?? "",
        twitterAlt:
          /<meta name="twitter:image:alt" content="(?<value>[^"]+)"\s*\/?>/u.exec(
            html
          )?.groups?.value ?? "",
      };
    })
  );

  for (const { ogAlt, twitterAlt } of results) {
    expect(ogAlt).not.toBe("");
    expect(twitterAlt).toBe(ogAlt);
  }
});

test("OpenSearch suggestions return matching titles", async () => {
  const { client } = await signUp();
  const token = `suggest${Date.now()}`;

  await client.content.micro.create({
    content: `可建议的微言 ${token}`,
    published: true,
  });

  const suggestionsUrl = `${e2eBaseURL}/opensearch/suggestions?q=${encodeURIComponent(token)}`;
  const response = await fetch(suggestionsUrl);

  const payload: unknown = await response.json();

  const [query, suggestions] = z
    .tuple([z.string(), z.array(z.string())])
    .parse(payload);

  expect(response.headers.get("content-type")).toContain(
    "application/x-suggestions+json"
  );
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
  expect(query).toBe(token);
  expect(
    suggestions.some((suggestion) => suggestion.includes(token))
  ).toBeTruthy();

  const etag = response.headers.get("etag");

  expect(etag).toBeTruthy();

  const cached = await fetch(suggestionsUrl, {
    headers: { "if-none-match": etag ?? "" },
  });

  expect(cached.status).toBe(304);
  expect(cached.headers.get("access-control-allow-origin")).toBe("*");
  expect(await cached.text()).toBe("");

  const empty = await fetch(`${e2eBaseURL}/opensearch/suggestions?q=`);

  expect(empty.headers.get("content-type")).toContain(
    "application/x-suggestions+json"
  );
});

test("OpenSearch suggestions include repository docs", async () => {
  const response = await fetch(
    `${e2eBaseURL}/opensearch/suggestions?q=${encodeURIComponent("部署")}`
  );

  const payload: unknown = await response.json();

  const [, suggestions] = z
    .tuple([z.string(), z.array(z.string())])
    .parse(payload);

  expect(suggestions).toContain("发布与部署");
});

test("the web app manifest names the site and its icon", async () => {
  const response = await fetch(`${e2eBaseURL}/manifest.webmanifest`);
  const payload: unknown = await response.json();

  const manifest = z
    .object({
      display: z.string(),
      icons: z.array(
        z.object({
          purpose: z.string().optional(),
          src: z.string(),
          type: z.string(),
        })
      ),
      id: z.string(),
      name: z.string(),
      shortcuts: z.array(z.object({ url: z.string() })),
      start_url: z.string(),
    })
    .parse(payload);

  expect(response.headers.get("content-type")).toContain(
    "application/manifest+json"
  );
  expect({ display: manifest.display, id: manifest.id }).toEqual({
    display: "standalone",
    id: "/",
  });
  expect(manifest.start_url).toBe("/");
  expect({
    maskable: manifest.icons.some(
      (icon) =>
        icon.purpose === "maskable" &&
        icon.src === "/icons/icon-maskable-512.png"
    ),
    png: manifest.icons.some(
      (icon) => icon.purpose === "any" && icon.src === "/icons/icon-512.png"
    ),
  }).toEqual({ maskable: true, png: true });
  expect(manifest.shortcuts.map((shortcut) => shortcut.url)).toEqual([
    "/blog",
    "/notes",
    "/diary",
    "/search",
  ]);
});

test("the social card route bounds untrusted text", async () => {
  const hostile = `${"a".repeat(400)}<>\\u0000`;

  const response = await fetch(
    `${e2eBaseURL}/api/og?title=${encodeURIComponent(hostile)}&description=${encodeURIComponent(hostile)}&category=${encodeURIComponent(hostile)}&date=not-a-date`
  );

  const bytes = new Uint8Array(await response.arrayBuffer());

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("image/png");
  expect(response.headers.get("cache-control")).toContain("s-maxage=86400");
  expect(bytes.byteLength).toBeGreaterThan(1000);
  expect(bytes.byteLength).toBeLessThan(4_000_000);
});

test("the social card carries the site accent", async ({ browser }) => {
  await browser.goto(
    `${e2eBaseURL}/api/og?title=${encodeURIComponent("玖弦小站")}`,
    { waitUntil: "networkidle" }
  );

  const accentPixels = await browser.evaluate(async () => {
    const image = document.querySelector("img");

    if (image === null) {
      throw new Error("social card image did not render");
    }

    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const context = canvas.getContext("2d");

    if (context === null) {
      throw new Error("canvas 2d context unavailable");
    }

    context.drawImage(image, 0, 0);

    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let accent = 0;

    for (let index = 0; index < data.length; index += 4) {
      if (
        data[index] === 0x8b &&
        data[index + 1] === 0x8c &&
        data[index + 2] === 0xff
      ) {
        accent += 1;
      }
    }

    return accent;
  });

  expect(accentPixels).toBeGreaterThan(1000);
});

test("the toolbox hub exposes a collection graph", async () => {
  const response = await fetch(`${e2eBaseURL}/toolbox`);
  const html = await response.text();
  const shelf = await fetch(`${e2eBaseURL}/toolbox/tools`);
  const shelfHtml = await shelf.text();

  expect(html).toContain('"@type":"CollectionPage"');
  expect(html).toContain('"name":"工具箱"');
  expect(html).toContain('"numberOfItems":4');
  expect(shelfHtml).toContain('"@type":"CollectionPage"');
  expect(shelfHtml).toContain('"name":"工具"');
});

test("the sitemap dates the blog list from its newest post", async ({
  browser,
}) => {
  const { client } = await signUp();

  await client.posts.create({
    bodyMd: "这篇文章把博客列表的 sitemap 日期固定在一个已知值。",
    publishedAt: "2020-01-01",
    status: "published",
    title: "sitemap 日期用例",
  });

  await browser.goto("/");

  const dates = await browser.evaluate(async () => {
    const response = await fetch("/sitemap.xml");

    const xml = new DOMParser().parseFromString(
      await response.text(),
      "application/xml"
    );

    const urls = [...xml.querySelectorAll("url")].map((node) => ({
      lastmod: node.querySelector("lastmod")?.textContent ?? null,
      path: new URL(node.querySelector("loc")?.textContent ?? location.origin)
        .pathname,
    }));

    const postDates = urls
      .filter(
        ({ path }) =>
          path.startsWith("/blog/") &&
          !path.startsWith("/blog/archive") &&
          !path.startsWith("/blog/taxonomy")
      )
      .flatMap(({ lastmod }) => (lastmod === null ? [] : [lastmod]));

    postDates.sort((left, right) => Date.parse(right) - Date.parse(left));

    return {
      blog: urls.find(({ path }) => path === "/blog")?.lastmod ?? null,
      newest: postDates[0] ?? null,
    };
  });

  expect(dates.newest).toBeTruthy();
  expect(dates.blog).toBe(dates.newest);
});

test("every sitemap URL resolves", async () => {
  const sitemapResponse = await fetch(`${e2eBaseURL}/sitemap.xml`);
  const xml = await sitemapResponse.text();

  const urls = [...xml.matchAll(/<loc>(?<url>.*?)<\/loc>/gu)].flatMap((match) =>
    match.groups?.url === undefined ? [] : [match.groups.url]
  );

  const imageUrls = [
    ...xml.matchAll(/<image:loc>(?<url>.*?)<\/image:loc>/gu),
  ].flatMap((match) =>
    match.groups?.url === undefined ? [] : [match.groups.url]
  );

  expect(urls.length).toBeGreaterThan(0);
  expect(imageUrls.every((url) => /^https?:\/\//u.test(url))).toBeTruthy();

  const results = await Promise.all(
    urls.map(async (url) => {
      const pageResponse = await fetch(url, { redirect: "manual" });

      await pageResponse.arrayBuffer();

      return { status: pageResponse.status, url };
    })
  );

  const failures = results.filter((result) => result.status !== 200);

  expect(failures).toEqual([]);
});

test("visitors are sent to sign in before seeing todos", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/todos");

  await expect(browser).toHaveURL("/login?redirect=%2Ftodos");
  await expect(screen.getByRole("heading", { name: "登录" })).toBeVisible();
});

test("the skip link moves focus into a single main landmark", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/blog");
  await browser.keyboard.press("Tab");
  await expect(screen.getByRole("link", { name: "跳到正文" })).toBeFocused();
  await browser.keyboard.press("Enter");

  const landmarks = await browser.evaluate(() => ({
    activeId:
      document.activeElement instanceof HTMLElement
        ? document.activeElement.id
        : null,
    mainCount: document.querySelectorAll("main").length,
  }));

  expect(landmarks).toEqual({ activeId: "content", mainCount: 1 });
});

test("an out-of-range blog page hides the pager", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const stamp = Date.now();

  const posts = await Promise.all(
    Array.from({ length: 11 }, async (_, index) => {
      const post = await client.posts.create({
        bodyMd: `分页边界测试文章 ${index}。`,
        publishedAt: `2099-01-${String(index + 1).padStart(2, "0")}`,
        status: "published",
        title: `分页边界 ${stamp} ${index}`,
      });

      return post;
    })
  );

  try {
    await visit(browser, "/blog?page=999999999");

    await expect(screen.getByRole("navigation", { name: "分页" })).toBeHidden();
  } finally {
    await Promise.all(
      posts.map(async (post) => {
        await client.posts.remove({ id: post.id });
      })
    );
  }
});

test("an out-of-range blog page links back to the first page", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const stamp = Date.now();

  const post = await client.posts.create({
    bodyMd: "分页恢复测试文章。",
    publishedAt: "2099-01-01",
    status: "published",
    title: `分页恢复 ${stamp}`,
  });

  try {
    await visit(browser, "/blog?page=999");

    const reset = screen.getByRole("link", { name: "回到第一页" });

    await expect(reset).toBeVisible();
    expect(await reset.getAttribute("href")).toBe("/blog");
  } finally {
    await client.posts.remove({ id: post.id });
  }
});

test("unsafe page numbers fall back to the first page", async () => {
  const paths = [
    "/blog?page=9007199254740992",
    "/blog?page=1e21",
    "/diary?page=9007199254740992",
    "/search?q=react&page=9007199254740992",
  ];

  const responses = await Promise.all(
    paths.map(async (path) => {
      const response = await fetch(`${e2eBaseURL}${path}`);

      return { html: await response.text(), path, status: response.status };
    })
  );

  for (const { html, path, status } of responses) {
    expect({ path, status }).toEqual({ path, status: 200 });
    expect(html).not.toContain("这一页出错了");
  }
});

test("a new user signs up and manages todos that persist across reloads", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/todos");
  const emptyState = screen.getByText("还没有待办。");
  await expect(emptyState).toBeVisible();

  await screen.getByLabel("新待办").fill("Buy milk");
  await screen.getByRole("button", { name: "添加" }).tap();
  const todo = screen.getByRole("checkbox", { name: "Buy milk" });
  await todo.tap();
  await expect(todo).toBeChecked();

  await reload(browser);
  await expect(todo).toBeChecked();

  await screen.getByRole("button", { name: "删除 Buy milk" }).tap();
  await expect(emptyState).toBeVisible();
});

test("an existing user signs in and returns to the page they asked for", async ({
  browser,
  screen,
}) => {
  const { email, client } = await signUp();
  await createTodo(client, "Existing todo");

  await visit(browser, "/todos");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();

  await expect(browser).toHaveURL("/todos");
  await expect(screen.getByText("Existing todo")).toBeVisible();
});

test("a wrong password is rejected", async ({ browser, screen }) => {
  const { email } = await signUp();

  await visit(browser, "/login");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill("wrong-password");
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();

  await expect(screen.getByRole("main").getByRole("alert")).toContainText(
    "邮箱或密码不正确"
  );
  await expect(browser).toHaveURL("/login");

  const error = screen.getByRole("main").getByRole("alert");
  await screen.getByLabel("密码").fill("still-wrong");
  await expect(error).toBeHidden();
});

test("signing out ends the session", async ({ browser, screen }) => {
  await signUpThroughUi(browser, screen);

  await screen.getByRole("button", { name: "Ada" }).tap();
  await screen.getByRole("menuitem", { name: "退出登录" }).tap();
  await expect(browser).toHaveURL("/");

  await visit(browser, "/todos");
  await expect(browser).toHaveURL("/login?redirect=%2Ftodos");
  await expect(screen.getByRole("heading", { name: "登录" })).toBeVisible();
});

test("revoking other sessions ends them", async ({ browser, screen }) => {
  const { email } = await signUp();

  const other = await fetch(`${e2eBaseURL}/api/auth/sign-in/email`, {
    body: JSON.stringify({ email, password }),
    headers: { "content-type": "application/json", origin: e2eBaseURL },
    method: "POST",
  });

  expect(other.status).toBe(200);

  const otherCookie = other.headers
    .getSetCookie()
    .map((header) => header.split(";")[0])
    .join("; ");

  await visit(browser, "/login");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();
  await expect(browser).toHaveURL("/settings/admin");

  await visit(browser, "/settings/security");

  const revoke = screen.getByRole("button", { name: "退出其他会话" });

  await expect(revoke).toBeVisible();
  await revoke.tap();
  await screen.getByRole("button", { name: "确认退出" }).tap();
  await expect(screen.getByText(/共 1 个未过期的会话/u)).toBeVisible();

  const revoked = await fetch(`${e2eBaseURL}/todos`, {
    headers: { cookie: otherCookie },
    redirect: "manual",
  });

  expect(revoked.status).toBe(307);
  expect(revoked.headers.get("location")).toContain("/login");
});

test("two-factor sign-in accepts an authenticator code and a backup code", async ({
  browser,
  screen,
}) => {
  const { email } = await signUp();

  await visit(browser, "/login");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();
  await expect(browser).toHaveURL("/settings/admin");

  await visit(browser, "/settings/two-factor");
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("button", { name: "绑定验证器应用" }).tap();

  const secret = (
    (await browser.locator("[data-testid=totp-secret]").textContent()) ?? ""
  ).trim();

  expect(secret).toMatch(/^[A-Z2-7]{16,}$/u);

  const backupCode = (
    (await browser
      .locator("[data-testid=backup-codes] li")
      .first()
      .textContent()) ?? ""
  ).trim();

  expect(backupCode).not.toBe("");

  await screen.getByRole("checkbox", { name: "我已保存备用验证码" }).check();
  await screen.getByLabel("验证码").fill(await freshTotp(secret));
  await screen.getByRole("button", { name: "开启两步验证" }).tap();
  await expect(screen.getByText("两步验证已开启。")).toBeVisible();

  await screen.getByRole("button", { name: "重新生成备用验证码" }).tap();
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("button", { name: "确认重新生成" }).tap();

  const newBackupCode = (
    (await browser
      .locator("[data-testid=regenerated-backup-codes] li")
      .first()
      .textContent()) ?? ""
  ).trim();

  expect(newBackupCode).not.toBe("");
  expect(newBackupCode).not.toBe(backupCode);

  await screen.getByRole("button", { name: "我已保存" }).tap();

  await screen.getByRole("button", { name: "Test User" }).tap();
  await screen.getByRole("menuitem", { name: "退出登录" }).tap();
  await expect(browser).toHaveURL("/");

  await visit(browser, "/login?redirect=/todos");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();
  await expect(screen.getByRole("heading", { name: "两步验证" })).toBeVisible();

  await screen.getByLabel("验证码").fill(await freshTotp(secret));
  await screen.getByRole("main").getByRole("button", { name: "验证" }).tap();
  await expect(browser).toHaveURL("/todos");

  await screen.getByRole("button", { name: "Test User" }).tap();
  await screen.getByRole("menuitem", { name: "退出登录" }).tap();
  await expect(browser).toHaveURL("/");

  await visit(browser, "/login?redirect=/todos");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();
  await expect(screen.getByRole("heading", { name: "两步验证" })).toBeVisible();

  await screen.getByRole("button", { name: "使用备用验证码" }).tap();
  await screen.getByLabel("备用验证码").fill(newBackupCode);
  await screen.getByRole("main").getByRole("button", { name: "验证" }).tap();
  await expect(browser).toHaveURL("/todos");
});

test("two-factor setup keeps keyboard focus through its states", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/two-factor");

  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("button", { name: "绑定验证器应用" }).tap();
  await expect(
    screen.getByRole("heading", { name: "扫描二维码" })
  ).toBeFocused();

  const secret = (
    (await browser.locator("[data-testid=totp-secret]").textContent()) ?? ""
  ).trim();

  await screen.getByRole("checkbox", { name: "我已保存备用验证码" }).check();
  await screen.getByLabel("验证码").fill(await freshTotp(secret));
  await screen.getByRole("button", { name: "开启两步验证" }).tap();
  await expect(screen.getByText("两步验证已开启。")).toBeFocused();

  await screen.getByRole("button", { name: "重新生成备用验证码" }).tap();
  await expect(screen.getByLabel("密码")).toBeFocused();
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("button", { name: "确认重新生成" }).tap();
  await expect(
    screen.getByRole("region", { name: "新的备用验证码" })
  ).toBeFocused();

  await screen.getByRole("button", { name: "我已保存" }).tap();
  await expect(
    screen.getByRole("button", { name: "重新生成备用验证码" })
  ).toBeFocused();

  await screen.getByRole("button", { name: "关闭两步验证" }).tap();
  await expect(screen.getByLabel("密码")).toBeFocused();
});

test("changing a password clears stale validation before saving", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/password");

  const save = screen.getByRole("button", { name: "更新密码" });
  await expect(save).toBeEnabled();

  await screen.getByLabel("当前密码").fill(password);
  await screen.getByLabel("新密码").fill("new-correct-horse-battery");
  await screen.getByLabel("再输一次新密码").fill("different-password");
  await save.tap();

  const error = screen.getByRole("main").getByRole("alert");
  await expect(error).toContainText("两次输入的新密码不一致。");

  await screen.getByLabel("再输一次新密码").fill("new-correct-horse-battery");
  await expect(error).toBeHidden();

  await save.tap();
  await expect(screen.getByRole("main").getByRole("status")).toContainText(
    "密码已更新。"
  );
});

test("the API token leave confirmation keeps keyboard focus", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/api/new?step=5");

  const trigger = screen.getByRole("button", { name: "完成，返回列表" });
  const dialog = screen.getByRole("dialog");
  const cancel = screen.getByRole("button", { name: "留在这页" });
  const confirm = screen.getByRole("button", { name: "离开并返回列表" });

  await trigger.tap();
  await expect(dialog).toBeVisible();
  await expect(cancel).toBeFocused();

  await cancel.press("Tab");
  await expect(confirm).toBeFocused();

  await confirm.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("an API token can be created, shown once, and revoked safely", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/api/new");

  const next = screen.getByRole("button", { name: "下一步" });
  await next.tap();
  await expect(screen.getByText("名称不能为空。")).toBeVisible();

  await screen.getByLabel("名称").fill("浏览器流程");
  await next.tap();
  await next.tap();
  await expect(screen.getByText("至少选择一个作用域。")).toBeVisible();

  await screen.getByRole("checkbox").first().check();
  await next.tap();
  await next.tap();
  await screen.getByRole("button", { name: "确认创建" }).tap();

  await expect(
    screen.getByRole("heading", { name: "「浏览器流程」已创建" })
  ).toBeVisible();
  const token = await browser.locator("output code").textContent();
  expect(token).not.toBeNull();
  expect(token?.length ?? 0).toBeGreaterThan(20);

  await reload(browser);
  await expect(
    screen.getByRole("heading", { name: "令牌已创建" })
  ).toBeVisible();
  await expect(browser.locator("[data-slot=api-token-result]")).toBeHidden();

  await screen.getByRole("button", { name: "完成，返回列表" }).tap();
  await screen.getByRole("button", { name: "离开并返回列表" }).tap();
  await expect(browser).toHaveURL("/settings/api");
  await expect(screen.getByRole("heading", { name: "现有令牌" })).toBeVisible();

  const headerCreate = screen.getByRole("link", { name: "新建令牌" });

  await expect(headerCreate).toBeVisible();

  const headerAction = await browser.evaluate(() => {
    const link = document.querySelector<HTMLAnchorElement>(
      'a[href="/settings/api/new"]'
    );

    return {
      dataSlot: link?.dataset.slot ?? null,
      height: Math.round(link?.getBoundingClientRect().height ?? 0),
      href: link?.getAttribute("href") ?? null,
    };
  });

  expect(headerAction).toEqual({
    dataSlot: "admin-create-link",
    height: 36,
    href: "/settings/api/new",
  });

  const detailHref = await screen
    .getByRole("link", { name: "查看详情 →" })
    .getAttribute("href");

  expect(detailHref).toMatch(/^\/settings\/api\/[^/]+$/u);
  await visit(browser, detailHref ?? "/settings/api");

  const tokenUsage = await browser
    .locator("[data-slot=api-token-detail]")
    .textContent();

  expect(tokenUsage).toContain(`${e2eBaseURL}/api/posts`);
  expect(tokenUsage).not.toContain("blog.hikarilink.org");

  const revoke = screen.getByRole("button", { name: "吊销令牌" });
  await revoke.tap();

  const dialog = screen.getByRole("alertdialog");
  const cancel = screen.getByRole("button", { name: "取消" });
  await expect(dialog).toBeVisible();
  await expect(cancel).toBeFocused();

  await browser.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(revoke).toBeFocused();
});

// The token list is site-wide and revoked rows stay listed, so this test runs after the settings
// flow above, which expects the list to hold only the token it created.
test("the standalone API accepts a scoped bearer token for writes", async () => {
  const { client } = await signUp();
  const standalone = new URL(e2eBaseURL);

  standalone.port = String(Number(standalone.port) + 1);

  const allowed = await client.apiTokens.create({
    name: "standalone posts token",
    scopes: ["posts:write"],
  });

  const forbidden = await client.apiTokens.create({
    name: "standalone notes token",
    scopes: ["notes:write"],
  });

  const title = `Standalone token write ${String(Date.now())}`;

  const write = await fetch(`${standalone.origin}/api/posts`, {
    body: JSON.stringify({ title }),
    headers: {
      authorization: `Bearer ${allowed.token}`,
      "content-type": "application/json",
    },
    method: "POST",
  });

  const denied = await fetch(`${standalone.origin}/api/posts`, {
    body: JSON.stringify({ title: `${title} denied` }),
    headers: {
      authorization: `Bearer ${forbidden.token}`,
      "content-type": "application/json",
    },
    method: "POST",
  });

  expect(write.status).toBe(200);
  expect(z.object({ title: z.string() }).parse(await write.json()).title).toBe(
    title
  );
  expect(denied.status).toBe(403);
});

test("the dark theme survives a reload", async ({ browser, screen }) => {
  await visit(browser, "/");

  await screen.getByRole("button", { name: "切换主题" }).tap();
  await screen.getByRole("menuitemradio", { name: "深色" }).tap();
  const html = browser.locator("html");
  await expect(browser).toHaveClass(html, /\bdark\b/u);

  await reload(browser);
  await expect(browser).toHaveClass(html, /\bdark\b/u);
});

test("the mobile navigation survives enlarged text and returns focus", async ({
  browser,
  screen,
}) => {
  await browser.setViewport({ height: 720, width: 320 });
  await visit(browser, "/");
  await browser.evaluate(() => {
    document.documentElement.style.fontSize = "200%";

    return true;
  });

  const trigger = browser.locator("header details summary").last();
  await trigger.tap();

  const navigation = screen.getByRole("navigation", {
    name: "主导航（移动）",
  });

  await expect(navigation).toBeVisible();

  const layout = await browser.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);

  await browser.keyboard.press("Escape");
  await expect(navigation).toBeHidden();

  const focusReturned = await browser.evaluate(() => {
    const active = document.activeElement;

    return (
      active instanceof HTMLElement &&
      active.tagName === "SUMMARY" &&
      active.textContent?.includes("菜单")
    );
  });

  expect(focusReturned).toBeTruthy();
});

test("search updates the URL without replacing the user's query", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/search");
  const input = screen.getByLabel("搜索关键词");

  await input.fill("React");
  await expect(browser).toHaveURL("/search?q=React");
  await expect(screen.getByText(/找到 \d+ 条结果/u)).toBeVisible();
  await expect(input).toBeFocused();
});

test("pressing slash focuses the home search field", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/");
  await browser.keyboard.press("/");

  await expect(screen.getByLabel("搜索关键词")).toBeFocused();
});

test("pressing slash opens search from any page", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/docs/authoring");
  await browser.keyboard.press("/");

  await expect(browser).toHaveURL("/search?focus=1");
  await expect(screen.getByLabel("搜索关键词")).toBeFocused();
});

test("pressing Control+K focuses the home search field", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/");
  await browser.keyboard.press("Control+k");

  await expect(screen.getByLabel("搜索关键词")).toBeFocused();
});

test("pressing Control+K opens search from any page", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/docs/authoring");
  await browser.keyboard.press("Control+k");

  await expect(browser).toHaveURL("/search?focus=1");
  await expect(screen.getByLabel("搜索关键词")).toBeFocused();
});

test("a late font load does not reflow search results", async ({
  browser,
  screen,
}) => {
  const fontPattern =
    /\/_next\/static\/media\/instrument-sans-latin-wght-normal\.[^/]+\.woff2$/u;

  const fontGate = Promise.withResolvers<boolean>();
  const fontRequested = Promise.withResolvers<boolean>();

  await browser.setViewport({ height: 844, width: 390 });
  await browser.route(fontPattern, async (route) => {
    fontRequested.resolve(true);
    await fontGate.promise;
    await route.continue();
  });

  await browser.goto(`/search?q=${encodeURIComponent("API 指南")}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(
    screen.getByRole("link", { name: "API 使用指南" })
  ).toBeVisible();

  const requested = await Promise.race([
    fontRequested.promise,
    sleep(5000).then(() => null),
  ]);

  if (requested === null) {
    throw new Error(
      "The search page did not request the Instrument Sans font."
    );
  }

  await sleep(150);

  const measure = async () =>
    await browser.evaluate(() => {
      const list = document.querySelector('[data-slot="search-docs"]');
      const link = list?.querySelector("a");

      if (list === null || link === null || link === undefined) {
        throw new Error("The search docs result is missing.");
      }

      const listBox = list.getBoundingClientRect();
      const linkBox = link.getBoundingClientRect();

      return {
        link: {
          height: linkBox.height,
          width: linkBox.width,
          x: linkBox.x,
          y: linkBox.y,
        },
        list: {
          height: listBox.height,
          width: listBox.width,
          x: listBox.x,
          y: listBox.y,
        },
      };
    });

  const before = await measure();
  const fontResponse = browser.waitForResponse(fontPattern, { timeout: 5000 });

  fontGate.resolve(true);
  const response = await fontResponse;

  expect(response.status).toBe(200);

  const fontReady = await browser.evaluate(async () => {
    await document.fonts.load('16px "Instrument Sans Variable"', "API");
    await document.fonts.ready;

    return document.fonts.check('16px "Instrument Sans Variable"', "API");
  });

  expect(fontReady).toBe(true);

  expect(await measure()).toEqual(before);
});

test("search includes the repository docs", async ({ browser, screen }) => {
  await visit(browser, "/search?q=%E9%83%A8%E7%BD%B2");

  await expect(screen.getByRole("heading", { name: "文档" })).toBeVisible();
  await expect(screen.getByRole("link", { name: "发布与部署" })).toBeVisible();
  expect(
    await browser.evaluate(() => {
      const link = [...document.querySelectorAll("a")].find(
        (anchor) => anchor.textContent?.trim() === "发布与部署"
      );

      return link?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
    })
  ).toBe("doc-title-deploying");

  await visit(browser, `/search?q=${encodeURIComponent("API 指南")}`);

  await expect(screen.getByRole("heading", { name: "文档" })).toBeVisible();
  await expect(
    screen.getByRole("link", { name: "API 使用指南" })
  ).toBeVisible();

  await visit(browser, "/search?q=%E9%83%A8%E7%BD%B2&page=2");

  await expect(screen.getByRole("heading", { name: "文档" })).toBeHidden();
  await expect(screen.getByRole("link", { name: "发布与部署" })).toBeHidden();
});

test("search includes micro notes and projects", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  const note = await client.content.micro.create({
    content: "可搜索的微言 Nujabes",
    published: true,
    tags: ["music"],
  });

  const project = await client.content.projects.create({
    description: "可搜索的项目摘要",
    published: true,
    title: "可搜索项目",
  });

  await visit(browser, "/search?q=Nujabes");
  await expect(screen.getByRole("heading", { name: "微言" })).toBeVisible();

  const noteLink = screen.getByRole("link", { name: /可搜索的微言/u });
  const noteHref = await noteLink.getAttribute("href");

  expect(noteHref).toBe(`/notes/${note.slug}`);
  await visit(browser, noteHref ?? "/notes");
  await expect(
    screen.getByRole("heading", { name: /可搜索的微言/u })
  ).toBeVisible();

  const sitemapResponse = await fetch(`${e2eBaseURL}/sitemap.xml`);
  const sitemap = await sitemapResponse.text();

  expect(sitemap).toContain(`/notes/${note.slug}`);

  await visit(
    browser,
    "/search?q=%E5%8F%AF%E6%90%9C%E7%B4%A2%E9%A1%B9%E7%9B%AE"
  );
  await expect(screen.getByRole("heading", { name: "项目" })).toBeVisible();
  await expect(screen.getByRole("link", { name: "可搜索项目" })).toBeVisible();
  expect(
    await browser.evaluate(() => {
      const link = [...document.querySelectorAll("a")].find(
        (anchor) => anchor.textContent?.trim() === "可搜索项目"
      );

      return link?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
    })
  ).toBe(`project-title-${project.id}`);
});

test("search includes every toolbox shelf", async ({ browser, screen }) => {
  const { client } = await signUp();
  const token = `toolboxprobe${Date.now()}`;

  await Promise.all([
    client.content.tools.create({
      category: "dev",
      name: `搜索工具 ${token}`,
      published: true,
    }),
    client.media.devices.create({
      category: "laptop",
      name: `搜索设备 ${token}`,
      published: true,
      specs: { CPU: token },
    }),
    client.content.skills.create({
      category: "frontend",
      name: `搜索技能 ${token}`,
    }),
    client.content.friends.create({
      name: `搜索友链 ${token}`,
      published: true,
      url: "https://example.com",
    }),
  ]);

  await visit(browser, `/search?q=${encodeURIComponent(token)}`);

  await expect(screen.getByRole("heading", { name: "工具箱" })).toBeVisible();
  await expect(
    screen.getByRole("link", { name: `搜索工具 ${token}` })
  ).toBeVisible();
  await expect(
    screen.getByRole("link", { name: `搜索设备 ${token}` })
  ).toBeVisible();
  await expect(
    screen.getByRole("link", { name: `搜索技能 ${token}` })
  ).toBeVisible();
  await expect(
    screen.getByRole("link", { name: `搜索友链 ${token}` })
  ).toBeVisible();
});

test("search includes albums and changelog releases", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const stamp = Date.now();
  const token = `editionprobe${stamp}`;
  const albumTitle = `搜索相册 ${token}`;
  const version = `edition-${stamp}`;

  const album = await client.media.albums.create({
    date: "2026-01-01",
    published: true,
    title: albumTitle,
  });

  const release = await client.content.changelog.create({
    changes: [`搜索发布 ${token}`],
    releasedAt: "2026-01-01",
    version,
  });

  await visit(browser, `/search?q=${encodeURIComponent(token)}`);

  await expect(screen.getByRole("heading", { name: "相册" })).toBeVisible();
  await expect(screen.getByRole("heading", { name: "更新日志" })).toBeVisible();
  await expect(screen.getByRole("link", { name: albumTitle })).toBeVisible();

  const albumHref = await screen
    .getByRole("link", { name: albumTitle })
    .getAttribute("href");

  const releaseHref = await screen
    .getByRole("link", { name: version })
    .getAttribute("href");

  expect({ albumHref, releaseHref }).toEqual({
    albumHref: `/albums/${album.slug ?? String(album.id)}`,
    releaseHref: `/changelog#${release.slug}`,
  });
  expect(
    await browser.evaluate((wantedTitle) => {
      const link = [...document.querySelectorAll("a")].find(
        (anchor) => anchor.textContent?.trim() === wantedTitle
      );

      return link?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
    }, albumTitle)
  ).toBe(`album-title-${album.id}`);

  await visit(browser, `/changelog#${release.slug}`);

  const releaseAnchor = await browser.evaluate(
    (id) => document.querySelector(`#${id}`) !== null,
    release.slug
  );

  expect(releaseAnchor).toBeTruthy();
});

test("search includes timeline entries", async ({ browser, screen }) => {
  const { client } = await signUp();
  const token = `timelineprobe${Date.now()}`;
  const title = `搜索时间线 ${token}`;

  const entry = await client.media.timeline.create({
    date: "2026-01-01",
    description: `时间线说明 ${token}`,
    published: true,
    title,
  });

  await visit(browser, `/search?q=${encodeURIComponent(token)}`);

  await expect(screen.getByRole("heading", { name: "时间线" })).toBeVisible();
  const link = screen.getByRole("link", { name: title });

  await expect(link).toBeVisible();
  expect(await link.getAttribute("href")).toBe(`/about#timeline-${entry.slug}`);

  await visit(browser, `/about#timeline-${entry.slug}`);

  const timelineAnchor = await browser.evaluate(
    (id) => document.querySelector(`#${id}`) !== null,
    `timeline-${entry.slug}`
  );

  expect(timelineAnchor).toBeTruthy();
});

test("search includes diary entries", async ({ browser, screen }) => {
  const { client } = await signUp();
  const token = `diaryprobe${Date.now()}`;
  const title = `搜索日记 ${token}`;
  const tag = `日记标签${Date.now().toString().slice(-5)}`;

  const entry = await client.media.diary.create({
    content: `日记正文 ${token}`,
    date: "2026-01-01",
    published: true,
    tags: [tag],
    title,
  });

  await visit(browser, `/search?q=${encodeURIComponent(token)}`);

  const link = screen.getByRole("link", { name: title });

  await expect(link).toBeVisible();
  expect(await link.getAttribute("href")).toBe(`/diary/${entry.slug}`);
  expect(
    await browser.evaluate((wantedTitle) => {
      const anchor = [...document.querySelectorAll("a")].find(
        (candidate) => candidate.textContent?.trim() === wantedTitle
      );

      return (
        anchor?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null
      );
    }, title)
  ).toBe(`diary-title-${entry.id}`);

  await visit(browser, `/diary/${entry.slug}`);
  await expect(screen.getByRole("heading", { name: title })).toBeVisible();

  await visit(browser, `/diary?tag=${encodeURIComponent(tag)}`);
  await expect(screen.getByRole("heading", { name: title })).toBeVisible();

  const sitemapResponse = await fetch(`${e2eBaseURL}/sitemap.xml`);
  const sitemap = await sitemapResponse.text();

  expect(sitemap).toContain(`/diary/${entry.slug}`);
});

test("an untitled diary entry reads its text once", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const token = `diaryonce${Date.now()}`;
  const content = `今天只记一句 ${token}`;

  const entry = await client.media.diary.create({
    content,
    date: "2026-01-02",
    published: true,
    tags: [],
  });

  await visit(browser, `/diary/${entry.slug}`);

  await expect(screen.getByRole("heading", { name: content })).toBeVisible();
  await expect(screen.getByText("分享这篇日记")).toBeVisible();
  expect(
    await browser.locator("article[data-slot=diary-entry] p").count()
  ).toBe(0);
});

test("a doc exposes its mobile table of contents", async ({
  browser,
  screen,
}) => {
  await browser.setViewport({ height: 844, width: 390 });
  await visit(browser, "/docs/authoring");
  await browser.evaluate(() => {
    window.scrollTo(0, 900);

    return window.scrollY;
  });
  await sleep(100);

  const railTops = await browser.evaluate(() => {
    const summaries = [...document.querySelectorAll("main details summary")];

    const docsSummary = summaries.find((summary) =>
      summary.textContent?.includes("文档目录")
    );

    const tocSummary = summaries.find((summary) =>
      summary.textContent?.includes("本页目录")
    );

    return {
      docsTop: docsSummary?.getBoundingClientRect().top ?? -1,
      scrollY: window.scrollY,
      tocTop: tocSummary?.getBoundingClientRect().top ?? -1,
    };
  });

  expect(railTops.scrollY).toBeGreaterThan(0);
  expect(Math.abs(railTops.docsTop - 64)).toBeLessThanOrEqual(1);
  expect(Math.abs(railTops.tocTop - 116)).toBeLessThanOrEqual(1);

  await browser.locator("main details summary").last().tap();
  await expect(
    screen.getByRole("navigation", { name: "本页目录（移动）" })
  ).toBeVisible();
});

test("a doc's structured breadcrumb matches its visible trail", async ({
  browser,
}) => {
  await visit(browser, "/docs/api");

  const trail = await browser.evaluate(() => ({
    jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')]
      .map((script) => script.textContent ?? "")
      .join("\n"),
    ogImage:
      document
        .querySelector('meta[property="og:image"]')
        ?.getAttribute("content") ?? "",
    visible: [
      ...document.querySelectorAll(
        'nav[aria-label="面包屑"] li:not([aria-hidden])'
      ),
    ].map((item) => item.textContent?.trim() ?? ""),
  }));

  expect(trail.visible).toEqual(["首页", "文档", "集成", "API 使用指南"]);
  expect(trail.jsonLd).toContain('"name":"集成"');
  expect(trail.jsonLd).toContain(
    `"item":"${e2eBaseURL}/docs#docs-section-%E9%9B%86%E6%88%90"`
  );
  expect(trail.jsonLd).toContain(`"item":"${e2eBaseURL}/docs/api"`);
  expect(trail.ogImage).not.toBe("");
  expect(trail.jsonLd).toContain(`"image":"${trail.ogImage}"`);

  await visit(browser, "/docs");

  const sectionAnchor = await browser.evaluate(
    () => document.querySelector("#docs-section-集成") !== null
  );

  expect(sectionAnchor).toBe(true);
});

test("table-of-contents rails stay pinned and track the reading position", async ({
  browser,
  screen,
}) => {
  await browser.setViewport({ height: 900, width: 1280 });

  const { client } = await signUp();
  const title = `目录固定测试 ${Date.now()}`;

  const bodyMd = Array.from(
    { length: 16 },
    (_, index) =>
      `## 小节 ${String(index + 1)}\n\n${"这是一段用于验证目录固定滚动的正文。".repeat(18)}`
  ).join("\n\n");

  const post = await client.posts.create({
    bodyMd,
    publishedAt: "2026-01-01",
    status: "published",
    title,
  });

  try {
    const url = `/blog/${post.slug ?? String(post.id)}`;

    const expectPinnedRail = async (width: number) => {
      await browser.setViewport({ height: 900, width });
      await visit(browser, url);
      await browser.evaluate(() => {
        window.scrollTo(0, 1200);

        return window.scrollY;
      });
      await sleep(100);

      const articleToc = await browser.evaluate(() => {
        const toc = document.querySelector('nav[aria-label="本页目录"]');

        if (!(toc instanceof HTMLElement)) {
          return null;
        }

        return {
          after: toc.getBoundingClientRect().top,
          scrollY: window.scrollY,
          visible: getComputedStyle(toc).display !== "none",
        };
      });

      expect(articleToc?.scrollY).toBeGreaterThan(0);
      expect(articleToc?.visible).toBe(true);
      expect(Math.abs((articleToc?.after ?? 0) - 96)).toBeLessThanOrEqual(1);
    };

    await expectPinnedRail(1280);
    await expectPinnedRail(1100);

    await browser.setViewport({ height: 900, width: 1280 });
    await visit(browser, url);
    await browser.evaluate(() => {
      const target = document
        .querySelectorAll('[data-slot="post-body"] h2')
        .item(2);

      if (!(target instanceof HTMLElement)) {
        return null;
      }

      window.scrollTo(
        0,
        window.scrollY + target.getBoundingClientRect().top - 80
      );

      return window.scrollY;
    });
    await sleep(100);

    const tracking = await browser.evaluate(() => {
      const toc = document.querySelector('nav[aria-label="本页目录"]');

      const target = document
        .querySelectorAll('[data-slot="post-body"] h2')
        .item(2);

      if (!(toc instanceof HTMLElement) || !(target instanceof HTMLElement)) {
        return null;
      }

      const current = toc.querySelector('a[aria-current="location"]');
      const activeHref = current?.getAttribute("href") ?? null;
      const activeText = current?.textContent?.trim() ?? null;

      const currentCount = toc.querySelectorAll(
        'a[aria-current="location"]'
      ).length;

      return {
        activeHref,
        activeText,
        currentCount,
        targetHref: `#${target.id}`,
        targetText: target.textContent?.trim() ?? null,
      };
    });

    expect(tracking?.activeHref).toBe(tracking?.targetHref);
    expect(tracking?.activeText).toBe(tracking?.targetText);
    expect(tracking?.currentCount).toBe(1);

    await browser.evaluate(() => {
      window.scrollTo(0, 0);

      return window.scrollY;
    });
    await sleep(100);

    const topActiveCount = await browser.evaluate(() => {
      const toc = document.querySelector('nav[aria-label="本页目录"]');

      return toc?.querySelectorAll('a[aria-current="location"]').length ?? -1;
    });

    expect(topActiveCount).toBe(0);

    await browser.setViewport({ height: 844, width: 390 });
    await visit(browser, url);
    await browser.evaluate(() => {
      window.scrollTo(0, 1200);

      return window.scrollY;
    });
    await sleep(100);

    const mobileToc = await browser.evaluate(() => {
      const details = document.querySelector(
        'section[data-slot="post"] details'
      );

      if (!(details instanceof HTMLDetailsElement)) {
        return null;
      }

      const summary = details.querySelector("summary");

      return {
        scrollY: window.scrollY,
        top: summary?.getBoundingClientRect().top ?? -1,
        visible: getComputedStyle(details).display !== "none",
      };
    });

    expect(mobileToc?.scrollY).toBeGreaterThan(0);
    expect(mobileToc?.visible).toBe(true);
    expect(Math.abs((mobileToc?.top ?? 0) - 64)).toBeLessThanOrEqual(1);

    await browser.locator('section[data-slot="post"] details summary').tap();
    await expect(
      screen.getByRole("navigation", { name: "本页目录（移动）" })
    ).toBeVisible();
  } finally {
    await client.posts.remove({ id: post.id });
  }
});

test("mobile disclosures stay in the viewport and support Escape and outside press", async ({
  browser,
}) => {
  const { client, cookie } = await signUp();
  const title = `折叠面板测试 ${Date.now()}`;

  const post = await client.posts.create({
    bodyMd: "## 第一节\n\n正文。\n\n### 子节\n\n正文。\n\n## 第二节\n\n正文。",
    publishedAt: "2026-01-01",
    status: "published",
    title,
  });

  const postPath = `/blog/${post.slug ?? String(post.id)}`;

  await browser.setCookies(
    cookie.split("; ").map((entry) => {
      const separator = entry.indexOf("=");

      return {
        name: entry.slice(0, separator),
        url: e2eBaseURL,
        value: entry.slice(separator + 1),
      };
    })
  );

  const surfaces = [
    {
      name: "mobile navigation",
      path: "/",
      pick: "last",
      selector: "header details summary",
    },
    {
      name: "docs directory",
      path: "/docs/authoring",
      pick: "first",
      selector: "main details summary",
    },
    {
      name: "settings directory",
      path: "/settings/admin",
      pick: "first",
      selector: "main details summary",
    },
    {
      name: "article table of contents",
      path: postPath,
      pick: "first",
      selector: 'section[data-slot="post"] details summary',
    },
  ] as const;

  const viewports = [
    { height: 568, width: 320 },
    { height: 844, width: 390 },
  ] as const;

  try {
    /* oxlint-disable no-await-in-loop -- each viewport and page pair needs the previous one to settle */
    for (const viewport of viewports) {
      await browser.setViewport(viewport);

      for (const surface of surfaces) {
        await visit(browser, surface.path);

        const triggers = browser.locator(surface.selector);

        const trigger =
          surface.pick === "last" ? triggers.last() : triggers.first();

        await trigger.tap();
        await sleep(200);

        const opened = await browser.evaluate(
          ({ pick, selector }) => {
            const summaries = [
              ...document.querySelectorAll<HTMLElement>(selector),
            ];

            const summary = pick === "last" ? summaries.at(-1) : summaries[0];

            if (summary === undefined) {
              return null;
            }

            const details = summary.closest("details");

            if (details === null) {
              return null;
            }

            const panel =
              details.querySelector<HTMLElement>(".disclosure-panel");

            if (panel === null) {
              return null;
            }

            const rect = panel.getBoundingClientRect();
            const style = getComputedStyle(panel);

            return {
              bottom: rect.bottom,
              left: rect.left,
              open: details.open,
              overflowY: style.overflowY,
              overscroll: style.overscrollBehaviorY,
              pageScrollWidth: document.documentElement.scrollWidth,
              panelClientWidth: panel.clientWidth,
              panelScrollWidth: panel.scrollWidth,
              right: rect.right,
              top: rect.top,
              viewportHeight: window.innerHeight,
              viewportWidth: document.documentElement.clientWidth,
            };
          },
          { pick: surface.pick, selector: surface.selector }
        );

        if (opened === null) {
          throw new TypeError(`The ${surface.name} panel did not open.`);
        }

        expect(opened.open).toBe(true);
        expect(opened.overflowY).toBe("auto");
        expect(opened.overscroll).toBe("contain");
        expect(opened.left).toBeGreaterThanOrEqual(0);
        expect(opened.top).toBeGreaterThanOrEqual(0);
        expect(opened.right).toBeLessThanOrEqual(opened.viewportWidth);
        expect(opened.bottom).toBeLessThanOrEqual(opened.viewportHeight);
        expect(opened.panelScrollWidth).toBeLessThanOrEqual(
          opened.panelClientWidth
        );
        expect(opened.pageScrollWidth).toBeLessThanOrEqual(
          opened.viewportWidth
        );

        await browser.keyboard.press("Escape");
        await sleep(50);

        const escaped = await browser.evaluate(
          ({ pick, selector }) => {
            const summaries = [
              ...document.querySelectorAll<HTMLElement>(selector),
            ];

            const summary = pick === "last" ? summaries.at(-1) : summaries[0];
            const details = summary?.closest("details");

            return {
              focused: document.activeElement === summary,
              open: details?.open ?? true,
            };
          },
          { pick: surface.pick, selector: surface.selector }
        );

        expect(escaped).toEqual({ focused: true, open: false });

        await trigger.tap();
        await sleep(200);

        const reopened = await browser.evaluate(
          ({ pick, selector }) => {
            const summaries = [
              ...document.querySelectorAll<HTMLElement>(selector),
            ];

            const summary = pick === "last" ? summaries.at(-1) : summaries[0];

            return summary?.closest("details")?.open ?? false;
          },
          { pick: surface.pick, selector: surface.selector }
        );

        expect(reopened).toBe(true);

        await browser.evaluate(() => {
          document.body.dispatchEvent(
            new PointerEvent("pointerdown", {
              bubbles: true,
              pointerType: "mouse",
            })
          );

          return true;
        });
        await sleep(50);

        const afterOutside = await browser.evaluate(
          ({ pick, selector }) => {
            const summaries = [
              ...document.querySelectorAll<HTMLElement>(selector),
            ];

            const summary = pick === "last" ? summaries.at(-1) : summaries[0];

            return summary?.closest("details")?.open ?? true;
          },
          { pick: surface.pick, selector: surface.selector }
        );

        expect(afterOutside).toBe(false);
      }
    }
    /* oxlint-enable no-await-in-loop */
  } finally {
    await client.posts.remove({ id: post.id });
  }
});

test("docs expose callouts as notes and name their task checkboxes", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/docs/authoring");

  await expect(browser.locator('[role="note"]').first()).toBeVisible();
  await expect(
    screen.getByRole("checkbox", { name: "任务状态" }).first()
  ).toBeVisible();
});

test("a micro tag opens the notes filed under it", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const tag = `中文标签${Date.now().toString().slice(-5)}`;

  await client.content.micro.create({
    content: "这条微言用来验证标签页。",
    published: true,
    tags: [tag],
    type: "text",
  });

  await visit(browser, "/notes");

  const href = await screen
    .getByRole("link", { name: `#${tag}` })
    .getAttribute("href");

  expect(href).toMatch(/^\/notes\/tag\//u);
  await visit(browser, href ?? "/notes");

  await expect(
    screen.getByRole("heading", { name: `标签：${tag}` })
  ).toBeVisible();
  await expect(screen.getByText("这条微言用来验证标签页。")).toBeVisible();

  const sitemapResponse = await fetch(`${e2eBaseURL}/sitemap.xml`);
  const sitemap = await sitemapResponse.text();

  expect(sitemap).toContain(`/notes/tag/${encodeURIComponent(tag)}`);

  const emptyTag = await fetch(
    `${e2eBaseURL}/notes/tag/${encodeURIComponent("空标签")}`
  );

  const emptyHtml = await emptyTag.text();

  expect(emptyHtml).toMatch(/name="robots" content="[^"]*noindex/u);
});

test("a release renders its changes, its markdown body and a permalink", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const version = `v9.${Date.now().toString().slice(-4)}`;

  const created = await client.content.changelog.create({
    bodyMd: "### 详情\n\n这是发布说明。",
    changes: ["修复了相册封面"],
    releasedAt: "2026-01-01",
    version,
  });

  await visit(browser, "/changelog");

  await expect(screen.getByText("修复了相册封面")).toBeVisible();
  await expect(screen.getByText("这是发布说明。")).toBeVisible();

  const permalink = await screen
    .getByRole("link", { name: version })
    .getAttribute("href");

  expect(permalink).toBe(`#${created.slug}`);
});

test("the archive labels a category with its name and links to it", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  await client.posts.create({
    categoryName: "工程",
    categorySlug: "engineering",
    publishedAt: "2026-01-01",
    status: "published",
    title: "E2E 归档文章",
  });

  await visit(browser, "/blog/archive");

  const category = screen.getByRole("link", { name: "工程" }).first();

  await expect(category).toBeVisible();
  expect(await category.getAttribute("href")).toBe(
    "/blog/taxonomy/category/engineering"
  );

  await visit(browser, "/blog/taxonomy/category/engineering");
  await expect(
    screen.getByRole("link", { name: "工程" }).first()
  ).toBeVisible();
});

test("archive month landmarks include their year", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  await client.posts.create({
    publishedAt: "2025-10-01",
    status: "published",
    title: "E2E 归档 2025 年 10 月",
  });
  await client.posts.create({
    publishedAt: "2026-10-01",
    status: "published",
    title: "E2E 归档 2026 年 10 月",
  });

  await visit(browser, "/blog/archive");

  await expect(
    screen.getByRole("region", { name: "2025 年 10 月" })
  ).toBeVisible();
  await expect(
    screen.getByRole("region", { name: "2026 年 10 月" })
  ).toBeVisible();
});

test("a filtered article list keeps its category when a tag is opened", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const tag = `filter-${Date.now()}`;

  await client.posts.create({
    categoryName: "工程",
    categorySlug: "engineering",
    publishedAt: "2026-01-01",
    status: "published",
    tagSlugs: [tag],
    title: `筛选文章 ${Date.now()}`,
  });

  await visit(browser, "/blog?category=engineering");

  const tagLink = screen.getByRole("link", { name: `#${tag}` });

  await expect(tagLink).toBeVisible();
  expect(await tagLink.getAttribute("href")).toBe(
    `/blog?category=engineering&tag=${tag}`
  );

  await tagLink.tap();
  await expect(browser).toHaveURL(`/blog?category=engineering&tag=${tag}`);
});

test("duplicated query keys fall back to their first value", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const title = `dupparam${Date.now()}`;

  const created = await client.posts.create({
    categoryName: "工程",
    categorySlug: "engineering",
    publishedAt: "2099-01-01",
    status: "published",
    title,
  });

  try {
    await visit(browser, "/blog?category=engineering&category=engineering");
    await expect(screen.getByText(title)).toBeVisible();

    await visit(
      browser,
      `/search?q=${encodeURIComponent(title)}&q=other&page=1&page=2`
    );
    await expect(screen.getByText(title)).toBeVisible();
  } finally {
    await client.posts.remove({ id: created.id });
  }
});

test("a newly published article shows its computed reading time on the home page", async ({
  browser,
}) => {
  const { client } = await signUp();
  const title = `阅读时长 ${Date.now()}`;

  const created = await client.posts.create({
    bodyMd: "字".repeat(401),
    publishedAt: "2099-01-01",
    status: "published",
    title,
  });

  try {
    await visit(browser, "/");

    const rowText = await browser.evaluate((wantedTitle) => {
      const rows = [
        ...document.querySelectorAll('[data-slot="portal-hero"] li'),
      ];

      return (
        rows.find((row) => row.textContent?.includes(wantedTitle))
          ?.textContent ?? null
      );
    }, title);

    expect(rowText).toContain("2 分钟");

    await visit(browser, "/blog");

    const listRowText = await browser.evaluate((wantedTitle) => {
      const articles = [
        ...document.querySelectorAll('[data-slot="article-list"] article'),
      ];

      return (
        articles.find((article) => article.textContent?.includes(wantedTitle))
          ?.textContent ?? null
      );
    }, title);

    expect(listRowText).toContain("2 分钟");
  } finally {
    await client.posts.remove({ id: created.id });
  }
});

test("the lead article reserves the cover column only when it has a cover", async ({
  browser,
}) => {
  await browser.setViewport({ height: 900, width: 1280 });

  const { client } = await signUp();
  const stamp = Date.now();

  const measureLead = async (title: string) =>
    await browser.evaluate((wantedTitle) => {
      const article = [
        ...document.querySelectorAll('[data-slot="article-list"] article'),
      ].find((candidate) => candidate.textContent?.includes(wantedTitle));

      const content = article?.children[1];

      const column =
        content instanceof HTMLElement ? content.firstElementChild : null;

      if (
        article === undefined ||
        !(content instanceof HTMLElement) ||
        !(column instanceof HTMLElement)
      ) {
        return null;
      }

      return {
        cover: article.querySelector('[data-slot="post-cover"]') !== null,
        ratio:
          column.getBoundingClientRect().width /
          content.getBoundingClientRect().width,
      };
    }, title);

  const plainTitle = `无封面头条 ${stamp}`;

  const plain = await client.posts.create({
    bodyMd: "无封面文章的正文。",
    publishedAt: "2099-01-02",
    status: "published",
    title: plainTitle,
  });

  const plainLayout = await (async () => {
    try {
      await visit(browser, "/blog");

      return await measureLead(plainTitle);
    } finally {
      await client.posts.remove({ id: plain.id });
    }
  })();

  expect(plainLayout).toMatchObject({ cover: false });
  expect(plainLayout?.ratio).toBeGreaterThan(0.95);

  const coveredTitle = `有封面头条 ${stamp}`;

  const covered = await client.posts.create({
    bodyMd: "有封面文章的正文。",
    coverKey: "/icons/icon-192.png",
    publishedAt: "2099-01-02",
    status: "published",
    title: coveredTitle,
  });

  const coveredLayout = await (async () => {
    try {
      await visit(browser, "/blog");

      return await measureLead(coveredTitle);
    } finally {
      await client.posts.remove({ id: covered.id });
    }
  })();

  expect(coveredLayout).toMatchObject({ cover: true });
  expect(coveredLayout?.ratio).toBeLessThan(0.95);
});

test("an owner adds a timeline entry that appears on the about page", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const title = `E2E 时间线 ${Date.now()}`;

  await client.media.timeline.create({
    date: "2026-01-01",
    description: "时间线说明",
    published: true,
    title,
  });

  await visit(browser, "/about");
  await expect(screen.getByText(title)).toBeVisible();
  await expect(screen.getByText("时间线说明")).toBeVisible();
});

test("an owner adds a tool that appears on the toolbox shelf", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const name = `E2E 工具 ${Date.now()}`;

  await client.content.tools.create({
    category: "editor",
    description: "工具说明",
    name,
    published: true,
  });

  await visit(browser, "/toolbox/tools");
  await expect(screen.getByText(name)).toBeVisible();
  await expect(screen.getByText("工具说明")).toBeVisible();

  const [shelf, sitemap] = await Promise.all([
    fetchHtml("/toolbox/tools"),
    fetchHtml("/sitemap.xml"),
  ]);

  expect(shelf).not.toMatch(/name="robots" content="[^"]*noindex/u);
  expect(sitemap).toContain(`${e2eBaseURL}/toolbox/tools`);
});

test("an owner adds a device that appears on the device shelf", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const name = `E2E 设备 ${Date.now()}`;

  await client.media.devices.create({
    brand: "Apple",
    category: "gear",
    description: "设备说明",
    name,
    published: true,
    specs: { CPU: "M4 Pro" },
    status: "active",
  });

  await visit(browser, "/toolbox/devices");
  await expect(screen.getByText(name)).toBeVisible();
  await expect(screen.getByText("设备说明")).toBeVisible();
  await expect(screen.getByText("M4 Pro")).toBeVisible();

  const [shelf, sitemap] = await Promise.all([
    fetchHtml("/toolbox/devices"),
    fetchHtml("/sitemap.xml"),
  ]);

  expect(shelf).not.toMatch(/name="robots" content="[^"]*noindex/u);
  expect(sitemap).toContain(`${e2eBaseURL}/toolbox/devices`);
});

test("an owner adds a skill that appears on the skills shelf", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const name = `E2E 技能 ${Date.now()}`;

  await client.content.skills.create({
    category: "backend",
    level: 80,
    levelLabel: "熟练",
    name,
  });

  await visit(browser, "/toolbox/skills");
  await expect(screen.getByText(name)).toBeVisible();
  await expect(screen.getByText("熟练")).toBeVisible();

  const [shelf, sitemap] = await Promise.all([
    fetchHtml("/toolbox/skills"),
    fetchHtml("/sitemap.xml"),
  ]);

  expect(shelf).not.toMatch(/name="robots" content="[^"]*noindex/u);
  expect(sitemap).toContain(`${e2eBaseURL}/toolbox/skills`);
});

test("an unrated skill omits the zero proficiency meter", async ({
  browser,
}) => {
  const { client } = await signUp();
  const name = `E2E 未评级技能 ${Date.now()}`;

  await client.content.skills.create({ category: "backend", name });

  await visit(browser, "/toolbox/skills");

  const text = await browser.evaluate((skillName) => {
    const rows = [...document.querySelectorAll('[data-slot="skill-list"] li')];

    return (
      rows.find((row) => row.textContent?.includes(skillName))?.textContent ??
      null
    );
  }, name);

  expect(text).toContain(name);
  expect(text).not.toContain("熟练度");
});

test("an owner adds a friend that appears on the friends shelf", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const name = `E2E 友链 ${Date.now()}`;

  await client.content.friends.create({
    description: "友链说明",
    name,
    published: true,
    url: "https://example.com",
  });

  await visit(browser, "/toolbox/friends");
  await expect(screen.getByText(name)).toBeVisible();
  await expect(screen.getByText("友链说明")).toBeVisible();

  const [shelf, sitemap] = await Promise.all([
    fetchHtml("/toolbox/friends"),
    fetchHtml("/sitemap.xml"),
  ]);

  expect(shelf).not.toMatch(/name="robots" content="[^"]*noindex/u);
  expect(sitemap).toContain(`${e2eBaseURL}/toolbox/friends`);
});

test("an owner creates a device from the writing desk", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/devices/new");

  const name = `E2E 后台设备 ${Date.now()}`;

  await screen.getByLabel("名称").fill(name);
  await screen.getByLabel("分类").fill("phone");
  await screen.getByLabel("规格").fill("CPU: M4 Pro\n内存: 36 GB");
  await screen.getByRole("button", { name: "创建" }).tap();

  await expect(screen.getByRole("heading", { name: "编辑设备" })).toBeVisible();
  expect(await browser.url()).toMatch(
    /\/settings\/admin\/devices\/[0-9a-f-]+$/u
  );

  await visit(browser, "/toolbox/devices");
  await expect(screen.getByText(name)).toBeVisible();
  await expect(screen.getByText("36 GB")).toBeVisible();
});

test("an owner creates a diary entry from the writing desk", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/diary/new");

  const title = `E2E 日记 ${Date.now()}`;

  await screen.getByLabel("标题").fill(title);
  await screen.getByLabel("心情").fill("平静");
  await screen.getByLabel("正文").fill("今天从后台写下这一条日记。");
  await screen.getByRole("button", { name: "创建" }).tap();

  await expect(screen.getByRole("heading", { name: "编辑日记" })).toBeVisible();
  expect(await browser.url()).toMatch(/\/settings\/admin\/diary\/[0-9a-f-]+$/u);

  await visit(browser, "/diary");
  await expect(screen.getByRole("heading", { name: title })).toBeVisible();
  await expect(screen.getByText("今天从后台写下这一条日记。")).toBeVisible();
});

test("deleting an admin entry requires confirmation", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/diary/new");

  const title = `E2E 删除日记 ${Date.now()}`;

  await screen.getByLabel("标题").fill(title);
  await screen.getByLabel("正文").fill("这条日记稍后会被删除。");
  await screen.getByRole("button", { name: "创建" }).tap();
  await expect(screen.getByRole("heading", { name: "编辑日记" })).toBeVisible();

  await screen.getByRole("button", { name: "删除" }).tap();
  await expect(screen.getByRole("button", { name: "确认删除" })).toBeVisible();
  await screen.getByRole("button", { name: "确认删除" }).tap();

  await expect(browser).toHaveURL("/settings/admin/diary");

  await visit(browser, "/diary");
  await expect(screen.getByText(title)).toBeHidden();
});

test("related editor actions wait for a pending mutation", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/diary/new");

  const title = `E2E 并发保护 ${Date.now()}`;

  await screen.getByLabel("标题").fill(title);
  await screen.getByLabel("正文").fill("这条日记用来验证保存和删除互锁。");
  await screen.getByRole("button", { name: "创建" }).tap();
  await expect(screen.getByRole("heading", { name: "编辑日记" })).toBeVisible();

  const save = screen.getByRole("button", { name: "保存" });
  const remove = screen.getByRole("button", { name: "删除" });

  await browser.route(/\/rpc(?:\/|$)/u, async (route) => {
    await sleep(350);
    await route.continue();
  });

  await save.tap();
  await sleep(100);
  expect(await save.isDisabled()).toBe(true);
  expect(await remove.isDisabled()).toBe(true);

  /* oxlint-disable no-await-in-loop -- wait for the delayed save response */
  let removeDisabled = true;

  for (let attempt = 0; attempt < 30 && removeDisabled; attempt += 1) {
    await sleep(100);
    removeDisabled = await remove.isDisabled();
  }
  /* oxlint-enable no-await-in-loop */

  expect(removeDisabled).toBe(false);

  await remove.tap();
  await screen.getByRole("button", { name: "确认删除" }).tap();
  await sleep(100);
  expect(await save.isDisabled()).toBe(true);
  await expect(browser).toHaveURL("/settings/admin/diary");
});

test("deleting from an admin list requires confirmation", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const content = `列表删除确认 ${Date.now()}`;

  await client.content.micro.create({ content, published: true });

  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/micro");

  const row = browser.locator("li").filter({ hasText: content });

  await row.getByRole("button", { name: /^删除/u }).tap();
  await expect(screen.getByRole("button", { name: "确认删除" })).toBeVisible();
  await screen.getByRole("button", { name: "确认删除" }).tap();

  await expect(screen.getByText(content)).toBeHidden();
});

test("delete confirmation moves focus and restores it", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/diary/new");

  const title = `E2E 焦点日记 ${Date.now()}`;

  await screen.getByLabel("标题").fill(title);
  await screen.getByLabel("正文").fill("这条日记用来验证删除确认的焦点。");
  await screen.getByRole("button", { name: "创建" }).tap();
  await expect(screen.getByRole("heading", { name: "编辑日记" })).toBeVisible();

  const trigger = screen.getByRole("button", { name: "删除" });

  await trigger.tap();
  const cancel = screen.getByRole("button", { name: "取消" });
  const confirm = screen.getByRole("button", { name: "确认删除" });

  await expect(cancel).toBeFocused();

  await cancel.press("Escape");
  await expect(confirm).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.tap();
  await expect(cancel).toBeFocused();
  await sleep(5200);
  await expect(confirm).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("an editor flags changes until they are saved", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  const entry = await client.media.diary.create({
    content: "这条日记用来验证未保存提示。",
    published: false,
    title: `未保存提示 ${Date.now()}`,
  });

  await signUpThroughUi(browser, screen);
  await visit(browser, `/settings/admin/diary/${entry.id}`);

  await screen.getByLabel("标题").fill(`未保存标题 ${Date.now()}`);
  await expect(screen.getByText("有未保存的更改")).toBeVisible();

  await screen.getByRole("button", { name: "保存" }).tap();
  await expect(screen.getByText("有未保存的更改")).toBeHidden();
});

test("markdown editor is labeled and focused from its visible label", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/posts/new");

  const editor = browser.locator('[contenteditable="true"]');

  const label = screen.getByRole("button", {
    name: "正文（Markdown / MDX）",
  });

  await expect(editor).toBeVisible();
  expect(await editor.getAttribute("id")).toBeTruthy();
  expect(await editor.getAttribute("aria-labelledby")).toBe(
    await label.getAttribute("id")
  );

  await label.tap();
  await expect(editor).toBeFocused();
});

test("an owner previews a saved draft in the article pipeline", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const title = `E2E 预览 ${Date.now()}`;

  const post = await client.posts.create({
    bodyMd: "## 预览小标题\n\n这是预览正文。",
    status: "draft",
    title,
  });

  await signUpThroughUi(browser, screen);
  await visit(browser, `/settings/admin/posts/${post.id}`);

  const preview = screen.getByRole("button", { name: "预览" });

  expect(await preview.getAttribute("href")).toBe(
    `/settings/admin/posts/${post.id}/preview`
  );

  await visit(browser, `/settings/admin/posts/${post.id}/preview`);
  expect(await browser.locator("title").textContent()).toBe(
    `预览 · ${await siteName(client)}`
  );
  await expect(
    screen.getByRole("heading", { level: 2, name: title })
  ).toBeVisible();
  await expect(screen.getByText("预览小标题")).toBeVisible();
  await expect(screen.getByText("这是预览正文。")).toBeVisible();
  await expect(screen.getByText("草稿", { exact: true })).toBeVisible();
});

test("an owner previews a saved project in the article pipeline", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const title = `E2E 项目预览 ${Date.now()}`;

  const project = await client.content.projects.create({
    bodyMd: "## 项目预览\n\n项目正文。",
    published: false,
    title,
  });

  await signUpThroughUi(browser, screen);
  await visit(browser, `/settings/admin/projects/${project.id}`);

  const preview = screen.getByRole("button", { name: "预览" });

  expect(await preview.getAttribute("href")).toBe(
    `/settings/admin/projects/${project.id}/preview`
  );

  await visit(browser, `/settings/admin/projects/${project.id}/preview`);
  expect(await browser.locator("title").textContent()).toBe(
    `预览 · ${await siteName(client)}`
  );
  await expect(
    screen.getByRole("heading", { level: 2, name: title })
  ).toBeVisible();
  await expect(screen.getByText("项目预览")).toBeVisible();
  await expect(screen.getByText("项目正文。")).toBeVisible();
  await expect(screen.getByText("草稿", { exact: true })).toBeVisible();
});

test("the micro editor keeps every image key", async ({ browser, screen }) => {
  const { client } = await signUp();
  const imageKeys = ["/icons/icon-192.png", "/icons/icon-512.png"];

  const note = await client.content.micro.create({
    content: `多图微言 ${Date.now()}`,
    imageKeys,
    published: true,
  });

  await signUpThroughUi(browser, screen);
  await visit(browser, `/settings/admin/micro/${note.id}`);

  const value = await browser.locator("#micro-images").inputValue();

  expect(value.split("\n")).toEqual(imageKeys);
});

test("the first note images preload without lazy loading", async () => {
  const { client } = await signUp();

  await client.content.micro.create({
    content: `预加载测试 ${Date.now()}`,
    imageKeys: ["/icons/icon-192.png", "/icons/icon-512.png"],
    published: true,
  });

  const response = await fetch(`${e2eBaseURL}/notes`);
  const html = await response.text();

  for (const src of ["/icons/icon-192.png", "/icons/icon-512.png"]) {
    const preload = new RegExp(
      `<link[^>]+rel="preload"[^>]+href="${src}"[^>]*>`,
      "u"
    );

    const tag = html.match(preload)?.[0] ?? "";

    expect(tag).not.toBe("");
    expect(tag).toMatch(/fetchpriority="high"/iu);
  }

  const listStart = html.indexOf('data-slot="micro-list"');

  expect(listStart).toBeGreaterThan(-1);

  const listHtml = html.slice(listStart);
  const firstImage = listHtml.search(/icon-(?:192|512)\.png/u);

  expect(firstImage).toBeGreaterThan(-1);

  const articleStart = listHtml.lastIndexOf("<article", firstImage);
  const articleEnd = listHtml.indexOf("</article>", articleStart);

  const images = [
    ...listHtml.slice(articleStart, articleEnd).matchAll(/<img[^>]+>/gu),
  ].map((match) => match[0]);

  expect(images.length).toBeGreaterThanOrEqual(2);
  expect(images.every((tag) => !tag.includes('loading="lazy"'))).toBeTruthy();
  expect(
    images.every((tag) => /fetchpriority="high"/iu.test(tag))
  ).toBeTruthy();
});

test("the timeline editor preserves a custom category", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  const entry = await client.media.timeline.create({
    category: "travel",
    date: "2026-01-01",
    published: true,
    title: `自定义分类 ${Date.now()}`,
  });

  await signUpThroughUi(browser, screen);
  await visit(browser, `/settings/admin/timeline/${entry.id}`);

  const value = await browser.locator("#timeline-category").inputValue();

  expect(value).toBe("travel");
});

test("the machine-readable indices list every content kind", async () => {
  const { client } = await signUp();
  const stamp = Date.now();
  const toolName = `E2E 索引工具 ${stamp}`;
  const skillName = `E2E 索引技能 ${stamp}`;
  const friendName = `E2E 索引友链 ${stamp}`;
  const diaryTitle = `E2E 索引日记 ${stamp}`;
  const timelineTitle = `E2E 索引时间线 ${stamp}`;

  await Promise.all([
    client.content.tools.create({
      category: "dev",
      name: toolName,
      published: true,
    }),
    client.content.skills.create({
      category: "backend",
      level: 80,
      name: skillName,
    }),
    client.content.friends.create({
      name: friendName,
      published: true,
      url: "https://example.com",
    }),
    client.media.diary.create({
      content: diaryTitle,
      date: "2026-01-01",
      published: true,
      title: diaryTitle,
    }),
    client.media.timeline.create({
      category: "life",
      date: "2026-01-01",
      description: timelineTitle,
      published: true,
      title: timelineTitle,
    }),
  ]);

  const [shortResponse, fullResponse] = await Promise.all([
    fetch(`${e2eBaseURL}/llms.txt`),
    fetch(`${e2eBaseURL}/llms-full.txt`),
  ]);

  const [shortIndex, fullIndex] = await Promise.all([
    shortResponse.text(),
    fullResponse.text(),
  ]);

  expect(shortIndex).toContain("## 工具箱");
  expect(fullIndex).toContain("## 工具箱");
  expect(shortIndex).toContain("E2E 相册");
  expect(fullIndex).toContain("E2E 相册");

  const missing = [
    toolName,
    skillName,
    friendName,
    diaryTitle,
    timelineTitle,
  ].filter((name) => !shortIndex.includes(name) || !fullIndex.includes(name));

  expect(missing).toEqual([]);
});

test("the taxonomy index publishes a collection schema for its categories and tags", async () => {
  const { client } = await signUp();
  const stamp = String(Date.now());
  const categorySlug = `schema-category-${stamp}`;
  const tagSlug = `schema-tag-${stamp}`;

  await client.posts.create({
    categoryName: "结构测试分类",
    categorySlug,
    publishedAt: "2026-01-01",
    status: "published",
    tagSlugs: [tagSlug],
    title: `结构测试文章 ${stamp}`,
  });

  const response = await fetch(`${e2eBaseURL}/blog/taxonomy`);
  const html = await response.text();

  expect(response.status).toBe(200);
  expect(html).toContain('"@type":"CollectionPage"');
  expect(html).toContain('"numberOfItems":');
  expect(html).toContain(`"url":"${e2eBaseURL}/blog/taxonomy"`);
  expect(html).toContain(
    `${e2eBaseURL}/blog/taxonomy/category/${categorySlug}`
  );
  expect(html).toContain(`${e2eBaseURL}/blog/taxonomy/tag/${tagSlug}`);
});

test("the sitemap percent-encodes non-ASCII taxonomy slugs", async () => {
  const { client } = await signUp();
  const stamp = String(Date.now());
  const categorySlug = `安全分类-${stamp}`;
  const tagSlug = `ai安全-${stamp}`;

  await client.posts.create({
    categoryName: "安全分类",
    categorySlug,
    publishedAt: "2026-01-01",
    status: "published",
    tagSlugs: [tagSlug],
    title: `非 ASCII 分类测试 ${stamp}`,
  });

  const sitemap = await fetchHtml("/sitemap.xml");

  const cases = [
    { kind: "category", slug: categorySlug },
    { kind: "tag", slug: tagSlug },
  ].map(({ kind, slug }) => {
    const encoded = encodeURIComponent(slug);
    const url = `${e2eBaseURL}/blog/taxonomy/${kind}/${encoded}`;

    return {
      page: fetchHtml(`/blog/taxonomy/${kind}/${encoded}`),
      rawUrl: `${e2eBaseURL}/blog/taxonomy/${kind}/${slug}`,
      url,
    };
  });

  const pages = await Promise.all(cases.map(async (item) => await item.page));

  for (const [index, item] of cases.entries()) {
    expect(sitemap).toContain(`<loc>${item.url}</loc>`);
    expect(sitemap).not.toContain(`<loc>${item.rawUrl}</loc>`);
    expect(pages[index]).toContain(`rel="canonical" href="${item.url}"`);
  }
});

test("taxonomy links percent-encode slugs with reserved and non-ASCII characters", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const stamp = String(Date.now());
  const categorySlug = `安全分类-${stamp}`;
  const tagSlug = `c#${stamp}`;
  const title = `编码分类与标签 ${stamp}`;

  const created = await client.posts.create({
    categoryName: "安全分类",
    categorySlug,
    publishedAt: "2026-01-01",
    status: "published",
    tagSlugs: [tagSlug],
    title,
  });

  const categoryHref = `/blog/taxonomy/category/${encodeURIComponent(categorySlug)}`;
  const tagHref = `/blog/taxonomy/tag/${encodeURIComponent(tagSlug)}`;
  const articlePath = `/blog/${created.slug ?? String(created.id)}`;

  /* oxlint-disable no-await-in-loop -- the pages are read one at a time for clear failures */
  for (const path of [
    articlePath,
    "/blog/archive",
    "/blog/taxonomy",
    tagHref,
  ]) {
    const html = await fetchHtml(path);

    expect({ category: html.includes(`href="${categoryHref}"`), path }).toEqual(
      { category: true, path }
    );
    expect({ path, tag: html.includes(`href="${tagHref}"`) }).toEqual({
      path,
      tag: true,
    });
  }
  /* oxlint-enable no-await-in-loop */

  const index = await fetchHtml("/blog/taxonomy");
  expect(index).toContain(`${e2eBaseURL}${categoryHref}`);
  expect(index).toContain(`${e2eBaseURL}${tagHref}`);

  const llms = await fetchHtml("/llms.txt");
  expect(llms).toContain(`${e2eBaseURL}${categoryHref}`);
  expect(llms).toContain(`${e2eBaseURL}${tagHref}`);

  const tagPage = await fetchHtml(tagHref);
  expect(tagPage).toContain(`${e2eBaseURL}${tagHref}#collection`);

  await visit(browser, tagHref);
  await expect(screen.getByRole("heading", { level: 1 })).toContainText(
    `c#${stamp}`
  );
  await expect(screen.getByRole("link", { name: title })).toBeVisible();
});

test("a taxonomy page links to its second page with the encoded slug", async () => {
  const { client } = await signUp();
  const stamp = String(Date.now());
  const tagSlug = `分页#${stamp}`;

  /* oxlint-disable no-await-in-loop -- sequential creates keep the fixture simple */
  for (let index = 0; index < 21; index += 1) {
    await client.posts.create({
      publishedAt: `2020-01-${String(index + 1).padStart(2, "0")}`,
      status: "published",
      tagSlugs: [tagSlug],
      title: `分页标签 ${stamp} ${index}`,
    });
  }
  /* oxlint-enable no-await-in-loop */

  const tagHref = `/blog/taxonomy/tag/${encodeURIComponent(tagSlug)}`;
  const firstPage = await fetchHtml(tagHref);

  expect(firstPage).toContain(`href="${tagHref}?page=2"`);
});

test("a taxonomy slug containing a literal percent escape stays reachable", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const stamp = String(Date.now());
  const tagSlug = `pct%20${stamp}`;

  await client.posts.create({
    categoryName: "百分号分类",
    publishedAt: "2026-02-01",
    status: "published",
    tagSlugs: [tagSlug],
    title: `百分号标签 ${stamp}`,
  });

  await visit(browser, `/blog/taxonomy/tag/${encodeURIComponent(tagSlug)}`);
  await expect(screen.getByRole("heading", { level: 1 })).toContainText(
    `pct%20${stamp}`
  );
});

test("a project opens its detail page with its body", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  const created = await client.content.projects.create({
    bodyMd: "## 细节\n\n这是项目正文。",
    description: "项目摘要",
    featured: true,
    link: "https://example.com/project-e2e",
    published: true,
    repo: "https://github.com/example/project-e2e",
    slug: "project-e2e",
    title: "E2E 项目",
  });

  await visit(browser, "/projects");
  await screen.getByRole("link", { name: "E2E 项目" }).tap();

  await expect(browser).toHaveURL(`/projects/${created.slug}`);
  await expect(screen.getByRole("heading", { name: "E2E 项目" })).toBeVisible();
  await expect(screen.getByText("这是项目正文。")).toBeVisible();
  await expect(screen.getByText("分享这个项目")).toBeVisible();
  await expect(screen.getByText("Featured")).toBeVisible();
  await expect(screen.getByText("Active")).toBeVisible();
  await expect(screen.getByRole("link", { name: "Visit" })).toBeVisible();
  await expect(screen.getByRole("link", { name: "Source" })).toBeVisible();
  await expect(browser.locator('[data-slot="project-icon"]')).toHaveCount(1);
});

test("admin views localize micro types and project statuses", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const stamp = Date.now();
  const content = `代码微言 ${stamp}`;
  const slug = `planned-e2e-${stamp}`;

  await client.content.micro.create({
    content,
    published: true,
    type: "code",
  });
  await client.content.projects.create({
    bodyMd: "计划中的项目正文。",
    description: "计划项目摘要",
    published: true,
    slug,
    status: "planned",
    title: `计划项目 ${stamp}`,
  });

  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/micro");
  await expect(screen.getByText(/代码 · \/notes\//u)).toBeVisible();

  await visit(browser, "/settings/admin/projects");
  await expect(
    screen.getByText(new RegExp(`计划中 · 排序 \\d+ · /projects/${slug}`, "u"))
  ).toBeVisible();

  await visit(browser, `/projects/${slug}`);
  await expect(screen.getByText("Planned")).toBeVisible();
});

test("an article lets a reader copy its link", async ({ browser, screen }) => {
  const { client } = await signUp();

  const post = await client.posts.create({
    bodyMd: "这篇文章用来验证分享操作。",
    publishedAt: "2026-01-01",
    status: "published",
    title: `分享测试 ${Date.now()}`,
  });

  await visit(browser, `/blog/${post.slug ?? String(post.id)}`);

  await browser.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: (text: string) => {
        document.body.dataset.copiedLink = text;
      },
    });

    return true;
  });

  const copy = screen.getByRole("button", { name: "复制链接" });
  await expect(copy).toBeVisible();
  await expect(screen.getByText("分享本文")).toBeVisible();
  await copy.tap();

  await expect(screen.getByText("链接已复制")).toBeVisible();

  const copied = await browser.evaluate(
    () => document.body.dataset.copiedLink ?? ""
  );

  expect(copied).toBe(`${e2eBaseURL}/blog/${post.slug ?? String(post.id)}`);
});

test("an article title shares its view transition name between the list and the detail", async ({
  browser,
}) => {
  const { client } = await signUp();
  const title = `转场标题 ${Date.now()}`;

  const post = await client.posts.create({
    bodyMd: "这篇文章用来验证标题转场。",
    publishedAt: "2026-01-01",
    status: "published",
    title,
  });

  await visit(browser, "/blog");

  const listName = await browser.evaluate((wantedTitle) => {
    const link = [...document.querySelectorAll("a")].find(
      (anchor) => anchor.textContent?.trim() === wantedTitle
    );

    return link?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
  }, title);

  await visit(browser, `/blog/${post.slug ?? String(post.id)}`);

  const detailName = await browser.evaluate(() => {
    const heading = document.querySelector("h1");

    return heading?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
  });

  expect(listName).toBe(`post-title-${post.id}`);
  expect(detailName).toBe(listName);
});

test("docs, projects and albums share their titles with their detail headings", async ({
  browser,
}) => {
  const { client } = await signUp();

  const projectTitle = `转场项目 ${Date.now()}`;

  const project = await client.content.projects.create({
    bodyMd: "项目正文。",
    description: "项目摘要",
    published: true,
    slug: `morph-project-${Date.now()}`,
    title: projectTitle,
  });

  const album = await client.media.albums.byRef({ segment: "e2e-album" });

  const cases = [
    {
      detail: "/docs/getting-started",
      list: "/docs",
      name: "doc-title-getting-started",
      title: "上手",
    },
    {
      detail: "/albums/e2e-album",
      list: "/albums",
      name: `album-title-${album.id}`,
      title: album.title,
    },
    {
      detail: `/projects/${project.slug}`,
      list: "/projects",
      name: `project-title-${project.id}`,
      title: projectTitle,
    },
  ];

  /* oxlint-disable no-await-in-loop -- the browser has one active tab, so the cases run in order */
  for (const item of cases) {
    await visit(browser, item.list);

    const listName = await browser.evaluate((wantedTitle) => {
      const link = [...document.querySelectorAll("a")].find(
        (anchor) =>
          anchor.textContent?.includes(wantedTitle) &&
          anchor.querySelector("[vt-name]") !== null
      );

      return link?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
    }, item.title);

    await visit(browser, item.detail);

    const detailName = await browser.evaluate(() => {
      const heading = document.querySelector("h1");

      return (
        heading?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null
      );
    });

    expect(listName).toBe(item.name);
    expect(detailName).toBe(item.name);
  }
  /* oxlint-enable no-await-in-loop */
});

test("a diary entry shares its title with the diary list", async ({
  browser,
}) => {
  const { client } = await signUp();
  const title = `转场日记 ${Date.now()}`;

  const entry = await client.media.diary.create({
    content: "这条日记用来验证标题转场。",
    date: "2030-01-01",
    published: true,
    title,
  });

  await visit(browser, "/diary");

  const listName = await browser.evaluate((wantedTitle) => {
    const link = [...document.querySelectorAll("a")].find(
      (anchor) =>
        anchor.textContent?.trim() === wantedTitle &&
        anchor.querySelector("[vt-name]") !== null
    );

    return link?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
  }, title);

  await visit(browser, `/diary/${entry.slug}`);

  const detailName = await browser.evaluate(() => {
    const heading = document.querySelector("h1");

    return heading?.querySelector("[vt-name]")?.getAttribute("vt-name") ?? null;
  });

  expect(listName).toBe(`diary-title-${entry.id}`);
  expect(detailName).toBe(listName);
});

test("an article shows a breadcrumb trail back to the writing index", async ({
  browser,
}) => {
  await browser.setViewport({ height: 844, width: 390 });

  const { client } = await signUp();

  const post = await client.posts.create({
    bodyMd: "这篇文章用来验证面包屑。",
    publishedAt: "2026-01-01",
    status: "published",
    title: `面包屑测试 ${Date.now()}`,
  });

  await visit(browser, `/blog/${post.slug ?? String(post.id)}`);

  const breadcrumb = await browser.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="面包屑"]');

    return nav === null
      ? null
      : {
          current:
            nav.querySelector('[aria-current="page"]')?.textContent ?? null,
          links: [...nav.querySelectorAll("a")].map((link) => ({
            href: link.getAttribute("href") ?? "",
            text: link.textContent ?? "",
          })),
        };
  });

  expect(breadcrumb).toEqual({
    current: post.title,
    links: [
      { href: "/", text: "首页" },
      { href: "/blog", text: "写作" },
    ],
  });

  const targetHeights = await browser.evaluate(() =>
    [...document.querySelectorAll('nav[aria-label="面包屑"] a')].map(
      (link) => link.getBoundingClientRect().height
    )
  );

  expect(
    targetHeights.length > 0 && targetHeights.every((height) => height >= 24)
  ).toBeTruthy();

  expect(await breadcrumbScope(browser)).toEqual({
    beforeArticle: true,
    insideArticle: false,
  });

  await browser.setViewport({ height: 900, width: 320 });

  const layout = await browser.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);
});

test("detail pages share the breadcrumb hierarchy", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const stamp = String(Date.now());
  const slug = `breadcrumb-project-${stamp}`;
  const categorySlug = `breadcrumb-category-${stamp}`;
  const microTag = `breadcrumb-tag-${stamp}`;

  await client.content.projects.create({
    bodyMd: "## 细节\n\n面包屑项目正文。",
    description: "面包屑项目摘要",
    published: true,
    slug,
    title: "面包屑项目",
  });

  await client.posts.create({
    categoryName: "面包屑分类",
    categorySlug,
    publishedAt: "2026-01-01",
    status: "published",
    title: "面包屑分类文章",
  });

  const note = await client.content.micro.create({
    content: "面包屑微言",
    published: true,
    tags: [microTag],
  });

  const entry = await client.media.diary.create({
    content: "面包屑日记正文",
    date: "2026-01-01",
    published: true,
    title: "面包屑日记",
  });

  const readTrail = async () => {
    const trail = await browser.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="面包屑"]');

      return nav === null
        ? null
        : {
            current:
              nav.querySelector('[aria-current="page"]')?.textContent ?? null,
            labels: [...nav.querySelectorAll("li:not([aria-hidden])")].map(
              (item) => item.textContent ?? ""
            ),
            links: [...nav.querySelectorAll("a")].map((link) => ({
              href: link.getAttribute("href") ?? "",
              text: link.textContent ?? "",
            })),
          };
    });

    return trail;
  };

  await visit(browser, `/projects/${slug}`);
  expect(await readTrail()).toEqual({
    current: "面包屑项目",
    labels: ["首页", "项目", "面包屑项目"],
    links: [
      { href: "/", text: "首页" },
      { href: "/projects", text: "项目" },
    ],
  });
  expect(await breadcrumbScope(browser)).toEqual({
    beforeArticle: true,
    insideArticle: false,
  });

  await visit(browser, "/albums/e2e-album");
  expect(await readTrail()).toEqual({
    current: "E2E 相册",
    labels: ["首页", "相册", "E2E 相册"],
    links: [
      { href: "/", text: "首页" },
      { href: "/albums", text: "相册" },
    ],
  });
  expect(await breadcrumbScope(browser)).toEqual({
    beforeArticle: null,
    insideArticle: false,
  });

  await visit(browser, "/docs/getting-started");
  expect(await readTrail()).toEqual({
    current: "上手",
    labels: ["首页", "文档", "入门", "上手"],
    links: [
      { href: "/", text: "首页" },
      { href: "/docs", text: "文档" },
    ],
  });
  expect(await breadcrumbScope(browser)).toEqual({
    beforeArticle: true,
    insideArticle: false,
  });

  await visit(browser, `/notes/${note.slug}`);
  await expect(screen.getByText("分享这条微言")).toBeVisible();
  expect(await readTrail()).toEqual({
    current: "面包屑微言",
    labels: ["首页", "微言", "面包屑微言"],
    links: [
      { href: "/", text: "首页" },
      { href: "/notes", text: "微言" },
    ],
  });
  expect(await breadcrumbScope(browser)).toEqual({
    beforeArticle: true,
    insideArticle: false,
  });

  await visit(browser, `/diary/${entry.slug}`);
  expect(await readTrail()).toEqual({
    current: "面包屑日记",
    labels: ["首页", "日记", "面包屑日记"],
    links: [
      { href: "/", text: "首页" },
      { href: "/diary", text: "日记" },
    ],
  });
  expect(await breadcrumbScope(browser)).toEqual({
    beforeArticle: true,
    insideArticle: false,
  });

  await visit(browser, `/blog/taxonomy/category/${categorySlug}`);
  expect(await readTrail()).toEqual({
    current: "分类：面包屑分类",
    labels: ["首页", "分类与标签", "分类：面包屑分类"],
    links: [
      { href: "/", text: "首页" },
      { href: "/blog/taxonomy", text: "分类与标签" },
    ],
  });

  await visit(browser, `/notes/tag/${encodeURIComponent(microTag)}`);
  expect(await readTrail()).toEqual({
    current: `标签：${microTag}`,
    labels: ["首页", "微言", `标签：${microTag}`],
    links: [
      { href: "/", text: "首页" },
      { href: "/notes", text: "微言" },
    ],
  });

  await browser.setViewport({ height: 900, width: 320 });
  await visit(browser, `/diary/${entry.slug}`);

  const layout = await browser.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);
});

test("an article shows a reading progress bar unless reduced motion is requested", async ({
  browser,
}) => {
  const { client } = await signUp();

  const post = await client.posts.create({
    bodyMd: Array.from(
      { length: 24 },
      (_, index) =>
        `## 第 ${index + 1} 节\n\n这一节用来让页面足够长，方便验证滚动进度。`
    ).join("\n\n"),
    publishedAt: "2026-01-01",
    status: "published",
    title: `阅读进度测试 ${Date.now()}`,
  });

  await visit(browser, `/blog/${post.slug ?? String(post.id)}`);

  const readProgress = async () => {
    const reading = await browser.evaluate(() => {
      const page = document.documentElement;
      const bar = document.querySelector('[data-slot="reading-progress"]');

      return bar === null
        ? null
        : {
            ariaHidden: bar.getAttribute("aria-hidden"),
            display: getComputedStyle(bar).display,
            progress: bar.getBoundingClientRect().width / page.clientWidth,
            scrollable: page.scrollHeight > window.innerHeight,
          };
    });

    return reading;
  };

  const start = await readProgress();
  expect(start).toMatchObject({
    ariaHidden: "true",
    display: "block",
    scrollable: true,
  });
  expect(start?.progress ?? 99).toBeLessThan(0.05);

  await browser.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);

    return true;
  });

  /* oxlint-disable no-await-in-loop -- wait for the compositor to advance the scroll timeline */
  let end = await readProgress();

  for (
    let attempt = 0;
    attempt < 30 && (end?.progress ?? 0) <= 0.95;
    attempt += 1
  ) {
    await sleep(16);
    end = await readProgress();
  }
  /* oxlint-enable no-await-in-loop */

  expect(end).toMatchObject({
    ariaHidden: "true",
    display: "block",
    scrollable: true,
  });
  expect(end?.progress ?? 0).toBeGreaterThan(0.95);

  await browser.emulateMedia({ reducedMotion: "reduce" });
  expect(await readProgress()).toMatchObject({
    ariaHidden: "true",
    display: "none",
  });
  await browser.emulateMedia({ reducedMotion: "no-preference" });
});

test("a docs page shows the reading progress bar unless reduced motion is requested", async ({
  browser,
}) => {
  await visit(browser, "/docs/getting-started");

  const readDisplay = async () => {
    const display = await browser.evaluate(() => {
      const bar = document.querySelector('[data-slot="reading-progress"]');

      return bar === null ? null : getComputedStyle(bar).display;
    });

    return display;
  };

  expect(await readDisplay()).toBe("block");
  await browser.emulateMedia({ reducedMotion: "reduce" });
  expect(await readDisplay()).toBe("none");
  await browser.emulateMedia({ reducedMotion: "no-preference" });
});

test("an article lazy-loads images in its body", async ({ browser }) => {
  const { client } = await signUp();

  const post = await client.posts.create({
    bodyMd:
      '![示例图](/icon.svg)\n\n<img src="/icon.svg" alt="原生图" loading="eager" />',
    publishedAt: "2026-01-01",
    status: "published",
    title: `图片加载测试 ${Date.now()}`,
  });

  await visit(browser, `/blog/${post.slug ?? String(post.id)}`);

  expect(
    await browser.evaluate(() =>
      [...document.querySelectorAll('[data-slot="post-body"] img')].map(
        (element) => ({
          alt: element.getAttribute("alt"),
          decoding: element.getAttribute("decoding"),
          loading: element.getAttribute("loading"),
        })
      )
    )
  ).toEqual([
    { alt: "示例图", decoding: "async", loading: "lazy" },
    { alt: "原生图", decoding: "async", loading: "eager" },
  ]);
});

test("album photos open a keyboard-friendly viewer", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/albums/e2e-album");

  const trigger = screen.getByRole("button", { name: "查看照片：第一张" });
  await trigger.tap();

  const dialog = screen.getByRole("dialog", { name: "E2E 相册" });
  await expect(dialog).toBeVisible();
  await expect(screen.getByText(/第 1 \/ 2 张/u)).toBeVisible();

  await browser.keyboard.press("ArrowRight");
  await expect(screen.getByText(/第 2 \/ 2 张/u)).toBeVisible();

  await browser.evaluate(() => {
    const stage = document.querySelector('[data-slot="album-viewer-stage"]');

    if (!(stage instanceof HTMLElement)) {
      throw new TypeError("album viewer stage is missing");
    }

    const touch = (clientX: number) =>
      new Touch({ clientX, clientY: 400, identifier: 1, target: stage });

    const fire = (type: string, touches: Touch[]) => {
      stage.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          cancelable: true,
          changedTouches: touches,
          targetTouches: touches,
          touches,
        })
      );
    };

    fire("touchstart", [touch(100)]);
    fire("touchend", [touch(300)]);

    return true;
  });
  await expect(screen.getByText(/第 1 \/ 2 张/u)).toBeVisible();

  await browser.keyboard.press("/");
  await expect(dialog).toBeVisible();
  await expect(browser).toHaveURL("/albums/e2e-album");

  await browser.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("an owner creates an album and adds a photo from the writing desk", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/admin/albums/new");

  const title = `E2E 相册 ${Date.now()}`;

  await screen.getByLabel("名称").fill(title);
  await screen.getByRole("button", { name: "创建" }).tap();

  await expect(screen.getByRole("heading", { name: "编辑相册" })).toBeVisible();
  expect(await browser.url()).toMatch(/\/settings\/admin\/albums\/\d+$/u);

  await screen.getByLabel("添加照片 key").fill("/icons/icon-192.png");
  await screen.getByRole("button", { name: "加入相册" }).tap();
  await expect(screen.getByText("1 / 1")).toBeVisible();

  await visit(browser, "/albums");

  const href = await screen
    .getByRole("link", { name: new RegExp(title, "u") })
    .getAttribute("href");

  expect(href).toMatch(/^\/albums\/[^/]+$/u);
  await visit(browser, href ?? "/albums");

  await expect(screen.getByRole("heading", { name: title })).toBeVisible();
  await expect(screen.getByRole("button", { name: /查看照片/u })).toBeVisible();
});

test("reordering album photos preserves unsaved edits", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  const album = await client.media.albums.create({
    published: true,
    title: `E2E 相册排序 ${Date.now()}`,
  });

  await client.media.albums.photos.create({
    albumId: album.id,
    height: 192,
    imageKey: "/icons/icon-192.png",
    sortOrder: 0,
    title: "第一张",
    width: 192,
  });

  const second = await client.media.albums.photos.create({
    albumId: album.id,
    height: 512,
    imageKey: "/icons/icon-512.png",
    sortOrder: 1,
    title: "第二张",
    width: 512,
  });

  await signUpThroughUi(browser, screen);
  await visit(browser, `/settings/admin/albums/${album.id}`);

  const managerSelector = '[data-slot="album-photo-manager"]';
  const edited = "尚未保存的新标题";
  const external = "另一窗口改过的标题";

  await browser
    .locator(`${managerSelector} li:nth-child(1) input[id$="-title"]`)
    .fill(edited);

  await client.media.albums.photos.update({
    id: second.id,
    title: external,
  });

  await browser
    .locator(`${managerSelector} li:nth-child(1) button[aria-label="下移照片"]`)
    .tap();

  /* oxlint-disable no-await-in-loop -- poll router.refresh until the reorder commits */
  let value = "";
  let synced = "";

  for (
    let attempt = 0;
    attempt < 30 && (value !== edited || synced !== external);
    attempt += 1
  ) {
    await sleep(100);
    value = await browser
      .locator(`${managerSelector} li:nth-child(2) input[id$="-title"]`)
      .inputValue();
    synced = await browser
      .locator(`${managerSelector} li:nth-child(1) input[id$="-title"]`)
      .inputValue();
  }
  /* oxlint-enable no-await-in-loop */

  expect({ synced, value }).toEqual({ synced: external, value: edited });
  await expect(
    browser
      .locator(`${managerSelector} output`)
      .filter({ hasText: "有未保存的更改" })
  ).toHaveCount(1);
});

test("an unusable password reset link explains the next step", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/reset-password?error=INVALID_TOKEN");

  await expect(
    screen.getByRole("heading", { name: "链接无法使用" })
  ).toBeVisible();
  await expect(screen.getByRole("link", { name: "忘记密码" })).toBeVisible();
});

test("analytics renders into public HTML only when enabled", async () => {
  const { client } = await signUp();
  const token = Date.now();
  const siteId = `analytics-${token}`;
  const scriptSrc = "https://example.invalid/analytics.js";
  const profile = profileInput(EMPTY_HERO);

  await client.site.updateProfile({
    ...profile,
    analytics: {
      enabled: false,
      provider: "custom",
      respectDnt: false,
      scriptSrc,
      siteId,
    },
  });

  try {
    const disabledHtml = await fetchAboutHtml();

    expect(disabledHtml).not.toContain(siteId);

    await client.site.updateProfile({
      ...profile,
      analytics: {
        enabled: true,
        provider: "custom",
        respectDnt: false,
        scriptSrc,
        siteId,
      },
    });

    const customHtml = await fetchAboutHtml();

    expect(customHtml).toContain(`data-site-id="${siteId}"`);
    expect(customHtml).toContain(scriptSrc);

    await client.site.updateProfile({
      ...profile,
      analytics: {
        enabled: true,
        provider: "umami",
        respectDnt: false,
        scriptSrc: "",
        siteId,
      },
    });

    const umamiHtml = await fetchAboutHtml();

    expect(umamiHtml).toContain(`data-website-id="${siteId}"`);
    expect(umamiHtml).toContain("https://cloud.umami.is/script.js");

    await client.site.updateProfile({
      ...profile,
      analytics: {
        enabled: true,
        provider: "plausible",
        respectDnt: false,
        scriptSrc: "",
        siteId,
      },
    });

    const plausibleHtml = await fetchAboutHtml();

    expect(plausibleHtml).toContain(`data-domain="${siteId}"`);
    expect(plausibleHtml).toContain("https://plausible.io/js/script.js");

    const googleId = `G-${token}`;

    await client.site.updateProfile({
      ...profile,
      analytics: {
        enabled: true,
        provider: "google",
        respectDnt: false,
        scriptSrc: "",
        siteId: googleId,
      },
    });

    const googleHtml = await fetchAboutHtml();

    expect(googleHtml).toContain(
      `https://www.googletagmanager.com/gtag/js?id=${googleId}`
    );
  } finally {
    await client.site.updateProfile(profile);
  }
});

test("the about page links internal social entries", async ({
  browser,
  screen,
}) => {
  await browser.setViewport({ height: 844, width: 390 });

  const { client } = await signUp();

  await client.site.updateProfile({
    analytics: {
      enabled: false,
      provider: "none",
      respectDnt: true,
      scriptSrc: "",
      siteId: "",
    },
    author: "",
    avatarUrl: "",
    description: "",
    email: "",
    hero: {
      badge: "",
      cta: "",
      ctaHref: "",
      description: "",
      meta: "",
      title: "",
    },
    name: "E2E 站点",
    nameEn: "",
    social: {
      github: "https://github.com/example",
      rss: "/rss.xml",
    },
    tagline: "",
  });

  await visit(browser, "/about");

  const rss = screen.getByRole("link", { name: "RSS 订阅" });

  await expect(rss).toBeVisible();
  expect(await rss.getAttribute("href")).toBe("/rss.xml");
  await expect(screen.getByRole("link", { name: "GitHub" })).toBeVisible();

  const contactHeights = await browser.evaluate(() =>
    [
      ...document.querySelectorAll(
        'section[aria-labelledby="contact-heading"] a'
      ),
    ].map((link) => link.getBoundingClientRect().height)
  );

  expect(
    contactHeights.length > 0 && contactHeights.every((height) => height >= 24)
  ).toBeTruthy();
});

test("standalone public text actions keep the 24px target floor", async ({
  browser,
}) => {
  await browser.setViewport({ height: 844, width: 390 });

  const { client } = await signUp();
  const stamp = Date.now();
  const tag = `touch-${stamp}`;
  const projectSlug = `touch-project-${stamp}`;
  let diaryId: string | undefined;
  let projectId: string | undefined;
  let friendId: string | undefined;
  let postId: number | undefined;

  try {
    const post = await client.posts.create({
      bodyMd: "触控目标文章正文",
      publishedAt: "2026-01-01",
      status: "published",
      title: `触控文章 ${stamp}`,
    });

    postId = post.id;

    const diary = await client.media.diary.create({
      content: "触控目标日记正文",
      date: "2026-01-01",
      published: true,
      tags: [tag],
      title: `触控日记 ${stamp}`,
    });

    diaryId = diary.id;

    const project = await client.content.projects.create({
      bodyMd: "触控目标项目正文",
      link: "https://example.com",
      published: true,
      repo: "https://github.com/example/repo",
      slug: projectSlug,
      title: `触控项目 ${stamp}`,
    });

    projectId = project.id;

    const friend = await client.content.friends.create({
      name: `触控友链 ${stamp}`,
      published: true,
      url: "https://example.com",
    });

    friendId = friend.id;

    const targets = [
      { path: "/blog", selector: 'a[href="/rss.xml"]' },
      { path: "/notes", selector: 'a[href="/notes/feed.xml"]' },
      { path: "/diary", selector: 'a[href="/diary/feed.xml"]' },
      {
        path: `/diary?tag=${encodeURIComponent(tag)}`,
        selector: 'a[href^="/diary?tag="]',
      },
      {
        path: `/projects/${projectSlug}`,
        selector: '[data-slot="project-detail"] a[target="_blank"]',
      },
      { path: "/toolbox/friends", selector: 'a[target="_blank"]' },
      {
        path: "/toolbox/tools",
        selector: '[data-slot="toolbox-section"] header nav a',
      },
      { path: "/blog/archive", selector: "main article h4 a" },
      { path: "/blog/archive", selector: "main footer a" },
      { path: "/blog/taxonomy", selector: "main footer a" },
    ];

    const failures: { heights: number[]; path: string; selector: string }[] =
      [];

    /* oxlint-disable no-await-in-loop -- the browser has one active page */
    for (const target of targets) {
      await visit(browser, target.path);

      const heights = await browser.evaluate(
        (selector) =>
          [...document.querySelectorAll(selector)].map(
            (link) => link.getBoundingClientRect().height
          ),
        target.selector
      );

      if (heights.length === 0 || heights.some((height) => height < 24)) {
        failures.push({ ...target, heights });
      }
    }
    /* oxlint-enable no-await-in-loop */

    expect(failures).toEqual([]);
  } finally {
    await Promise.allSettled([
      ...(diaryId === undefined
        ? []
        : [client.media.diary.remove({ id: diaryId })]),
      ...(projectId === undefined
        ? []
        : [client.content.projects.remove({ id: projectId })]),
      ...(friendId === undefined
        ? []
        : [client.content.friends.remove({ id: friendId })]),
      ...(postId === undefined ? [] : [client.posts.remove({ id: postId })]),
    ]);
  }
});

test("notes and diary publish their own RSS feeds", async () => {
  const { client } = await signUp();
  const token = `feed${Date.now()}`;

  await Promise.all([
    client.content.micro.create({
      content: `微言 ${token}`,
      published: true,
      tags: ["micro-feed"],
    }),
    client.media.diary.create({
      content: `日记 ${token}`,
      date: "2026-01-01",
      published: true,
      tags: ["diary-feed"],
      title: `日记 ${token}`,
    }),
  ]);

  const [noteFeed, diaryFeed, notesPage, diaryPage] = await Promise.all([
    fetch(`${e2eBaseURL}/notes/feed.xml`),
    fetch(`${e2eBaseURL}/diary/feed.xml`),
    fetch(`${e2eBaseURL}/notes`),
    fetch(`${e2eBaseURL}/diary`),
  ]);

  const [noteXml, diaryXml, notesHtml, diaryHtml] = await Promise.all([
    noteFeed.text(),
    diaryFeed.text(),
    notesPage.text(),
    diaryPage.text(),
  ]);

  expect(noteFeed.headers.get("content-type")).toContain("application/rss+xml");
  expect({
    category: noteXml.includes("<category>micro-feed</category>"),
    token: noteXml.includes(token),
  }).toEqual({ category: true, token: true });
  expect(diaryFeed.headers.get("content-type")).toContain(
    "application/rss+xml"
  );
  expect({
    category: diaryXml.includes("<category>diary-feed</category>"),
    token: diaryXml.includes(token),
  }).toEqual({ category: true, token: true });
  expect({
    diary: diaryHtml.includes("/diary/feed.xml"),
    notes: notesHtml.includes("/notes/feed.xml"),
  }).toEqual({ diary: true, notes: true });
});

test("RSS links open the feed documents", async ({ browser, screen }) => {
  await visit(browser, "/blog");
  await screen.getByRole("link", { name: "RSS 订阅" }).tap();

  await expect(browser).toHaveURL("/rss.xml");

  await visit(browser, "/notes");
  await screen.getByRole("link", { name: "RSS 订阅" }).tap();

  await expect(browser).toHaveURL("/notes/feed.xml");

  await visit(browser, "/diary");
  await screen.getByRole("link", { name: "RSS 订阅" }).tap();

  await expect(browser).toHaveURL("/diary/feed.xml");
});

test("the home hero renders the owner's headline, CTA, and footnote", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const token = `hero${Date.now()}`;
  const nameEn = `NS${token}`;
  const heading = `主标题 ${token} ${nameEn}`;
  const description = `主视觉描述 ${token}`;
  const meta = `脚注 ${token}`;

  await client.site.updateProfile({
    ...profileInput({
      badge: `徽标 ${token}`,
      cta: "浏览归档",
      ctaHref: "/blog/archive",
      description,
      meta,
      title: heading,
    }),
    nameEn,
  });

  try {
    await visit(browser, "/");

    await expect(
      screen.getByRole("heading", { level: 1, name: heading })
    ).toBeVisible();
    await expect(screen.getByText(nameEn, { exact: true })).not.toBeVisible();
    await expect(screen.getByText(`徽标 ${token}`)).toBeVisible();
    await expect(screen.getByText(description)).toBeVisible();
    await expect(screen.getByText(meta)).toBeVisible();

    const cta = screen.getByRole("link", { name: "浏览归档" });

    await expect(cta).toBeVisible();
    expect(await cta.getAttribute("href")).toBe("/blog/archive");

    const actionBackgrounds = await browser.evaluate(() => {
      const hero = document.querySelector('[data-slot="portal-hero"]');

      const search = [...(hero?.querySelectorAll("button") ?? [])].find(
        (button) => button.textContent?.trim() === "搜索"
      );

      const action = [...(hero?.querySelectorAll("a") ?? [])].find(
        (link) => link.textContent?.trim() === "浏览归档"
      );

      return {
        action:
          action instanceof HTMLElement
            ? getComputedStyle(action).backgroundColor
            : null,
        search:
          search instanceof HTMLElement
            ? getComputedStyle(search).backgroundColor
            : null,
      };
    });

    expect(actionBackgrounds.search).not.toBeNull();
    expect(actionBackgrounds.action).not.toBeNull();
    expect(actionBackgrounds.search).not.toBe(actionBackgrounds.action);
  } finally {
    await client.site.updateProfile(profileInput(EMPTY_HERO));
  }
});

test("the home page gives every latest-item date a machine-readable timestamp", async ({
  browser,
}) => {
  await visit(browser, "/");

  const timestamps = await browser.evaluate(() =>
    [...document.querySelectorAll('[data-slot="portal-hero"] time')].map(
      (time) => ({
        dateTime: time.getAttribute("datetime"),
        text: time.textContent?.trim() ?? "",
      })
    )
  );

  expect(timestamps.length).toBeGreaterThan(0);

  for (const timestamp of timestamps) {
    expect(timestamp.text.length).toBeGreaterThan(0);
    expect(timestamp.dateTime).toMatch(/^\d{4}-\d{2}-\d{2}T/u);
    expect(Number.isNaN(Date.parse(timestamp.dateTime ?? ""))).toBe(false);
  }
});

test("a raw HTML table hydrates without a browser-inserted tbody mismatch", async ({
  browser,
}) => {
  const { client } = await signUp();
  const title = `表格水合 ${Date.now()}`;

  const post = await client.posts.create({
    bodyMd: "<table>\n  <tr>\n    <td>示例单元格</td>\n  </tr>\n</table>",
    publishedAt: "2026-01-01",
    status: "published",
    title,
  });

  try {
    const errorKey = `hydration-errors-${String(post.id)}`;

    await browser.addInitScript((key) => {
      window.addEventListener("error", (event) => {
        const previous = sessionStorage.getItem(key) ?? "";

        sessionStorage.setItem(key, `${previous}${event.message}\n`);
      });
    }, errorKey);

    await visit(browser, `/blog/${post.slug ?? String(post.id)}`);

    const result = await browser.evaluate((key) => {
      const table = document.querySelector('[data-slot="post-body"] table');
      const wrapper = table?.parentElement;

      return {
        errors: sessionStorage.getItem(key) ?? "",
        groupLabel: wrapper?.getAttribute("aria-label") ?? "",
        groupRole: wrapper?.getAttribute("role") ?? "",
        rows: table?.querySelectorAll(":scope > tbody > tr").length ?? 0,
        tableClass: table?.getAttribute("class") ?? "",
        text: table?.textContent ?? "",
      };
    }, errorKey);

    expect(result.errors).toBe("");
    expect(result.groupRole).toBe("group");
    expect(result.groupLabel).toBe("表格，可横向滚动");
    expect(result.rows).toBe(1);
    expect(result.tableClass).toBe("my-0");
    expect(result.text).toContain("示例单元格");
  } finally {
    await client.posts.remove({ id: post.id });
  }
});

test("the mobile table of contents fits the viewport before scrolling", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();
  const title = `目录高度 ${Date.now()}`;

  const bodyMd = Array.from(
    { length: 30 },
    (_, index) => `## 目录项 ${String(index + 1)}\n\n短正文。`
  ).join("\n\n");

  const post = await client.posts.create({
    bodyMd,
    publishedAt: "2026-01-01",
    status: "published",
    title,
  });

  try {
    await browser.setViewport({ height: 844, width: 390 });
    await visit(browser, `/blog/${post.slug ?? String(post.id)}`);

    await browser.locator('section[data-slot="post"] details summary').tap();
    await expect(
      screen.getByRole("navigation", { name: "本页目录（移动）" })
    ).toBeVisible();

    const panel = await browser.evaluate(() => {
      const details = document.querySelector(
        'section[data-slot="post"] details'
      );

      const element = details?.querySelector(".disclosure-panel");

      if (!(element instanceof HTMLElement)) {
        return null;
      }

      return {
        bottom: element.getBoundingClientRect().bottom,
        scrollY: window.scrollY,
        viewport: window.innerHeight,
      };
    });

    expect(panel?.scrollY).toBe(0);
    expect(panel?.bottom ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(
      panel?.viewport ?? 0
    );
  } finally {
    await client.posts.remove({ id: post.id });
  }
});

test("a mouse press pulses on interactive controls only", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/");

  const pulseResult = await browser.evaluate(() => {
    const control = document.querySelector('[data-slot="module-tile"]');

    if (!(control instanceof HTMLElement)) {
      return null;
    }

    const rect = control.getBoundingClientRect();

    control.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        pointerType: "mouse",
      })
    );

    const pulse = document.querySelector(".interaction-feedback");

    if (!(pulse instanceof HTMLElement)) {
      return null;
    }

    const ring = pulse.querySelector(".interaction-feedback-ring");
    const styles = getComputedStyle(pulse);

    return {
      ariaHidden: pulse.getAttribute("aria-hidden"),
      pointerEvents: styles.pointerEvents,
      position: styles.position,
      ringAnimation:
        ring instanceof HTMLElement
          ? getComputedStyle(ring).animationName
          : null,
    };
  });

  expect(pulseResult).toEqual({
    ariaHidden: "true",
    pointerEvents: "none",
    position: "fixed",
    ringAnimation: "interaction-feedback-ring",
  });
  await expect(browser.locator(".interaction-feedback")).toHaveCount(0);

  const nonInteractiveCount = await browser.evaluate(() => {
    const text = document.querySelector('[data-slot="portal-hero"] p');

    if (
      !(text instanceof HTMLElement) ||
      text.closest('button, a[href], summary, [role="button"]') !== null
    ) {
      return null;
    }

    const rect = text.getBoundingClientRect();

    text.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        pointerType: "mouse",
      })
    );

    return document.querySelectorAll(".interaction-feedback").length;
  });

  expect(nonInteractiveCount).toBe(0);

  await visit(browser, "/albums/e2e-album");
  await screen.getByRole("button", { name: "查看照片：第一张" }).tap();
  await expect(screen.getByRole("dialog", { name: "E2E 相册" })).toBeVisible();

  const dialogPulse = await browser.evaluate(() => {
    const dialog = document.querySelector("dialog[open]");

    const next = dialog?.querySelector<HTMLElement>(
      'button[aria-label="下一张照片"]'
    );

    if (!(dialog instanceof HTMLElement) || !(next instanceof HTMLElement)) {
      return null;
    }

    const rect = next.getBoundingClientRect();

    next.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        button: 0,
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
        pointerType: "mouse",
      })
    );

    const pulse = dialog.querySelector(".interaction-feedback");

    return {
      insideDialog: pulse !== null,
      parentIsDialog: pulse?.parentElement === dialog,
    };
  });

  expect(dialogPulse).toEqual({ insideDialog: true, parentIsDialog: true });
  await browser.keyboard.press("Escape");
  await visit(browser, "/");

  await browser.emulateMedia({ reducedMotion: "reduce" });

  try {
    const reducedMotionCount = await browser.evaluate(() => {
      const control = document.querySelector('[data-slot="module-tile"]');

      if (!(control instanceof HTMLElement)) {
        return null;
      }

      const rect = control.getBoundingClientRect();

      control.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          button: 0,
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height / 2,
          pointerType: "mouse",
        })
      );

      return document.querySelectorAll(".interaction-feedback").length;
    });

    expect(reducedMotionCount).toBe(0);
  } finally {
    await browser.emulateMedia({ reducedMotion: "no-preference" });
  }
});
