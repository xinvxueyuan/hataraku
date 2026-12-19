import { Hono } from "hono";
import { describe, expect, it } from "vite-plus/test";

import { publicCors } from "./public-cors.ts";

const createApp = () =>
  new Hono()
    .use(publicCors)
    .get("/api/health", (c) => c.text("ok"))
    .post("/api/health", (c) => c.text("ok"))
    .get("/health", (c) => c.text("other"));

const origin = "https://example.com";

describe(publicCors, () => {
  it("grants a wildcard origin to public reads", async () => {
    const get = await createApp().request("/api/health", {
      headers: { origin },
    });

    const head = await createApp().request("/api/health", {
      headers: { origin },
      method: "HEAD",
    });

    expect(get.headers.get("access-control-allow-origin")).toBe("*");
    expect(head.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("keeps the health probe uncached while granting read CORS", async () => {
    const response = await createApp().request("/api/health", {
      headers: { origin },
    });

    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("answers a read preflight with the read-only method list", async () => {
    const response = await createApp().request("/api/health", {
      headers: {
        "access-control-request-method": "GET",
        origin,
      },
      method: "OPTIONS",
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("access-control-allow-methods")).toBe(
      "GET, HEAD, OPTIONS"
    );
  });

  it("answers a preflight for a trailing-slash public path", async () => {
    const response = await createApp().request("/api/health/", {
      headers: {
        "access-control-request-method": "GET",
        origin,
      },
      method: "OPTIONS",
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("grants CORS to the API document and spec", async () => {
    const docs = await createApp().request("/api", { headers: { origin } });

    const spec = await createApp().request("/api/openapi.json", {
      headers: { origin },
    });

    expect(docs.headers.get("access-control-allow-origin")).toBe("*");
    expect(spec.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("marks non-public API responses as non-cacheable", async () => {
    const response = await createApp().request("/api/health", {
      headers: { origin },
      method: "POST",
    });

    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("refuses a write preflight and leaves non-API paths alone", async () => {
    const write = await createApp().request("/api/health", {
      headers: {
        "access-control-request-method": "POST",
        origin,
      },
      method: "OPTIONS",
    });

    const other = await createApp().request("/health", {
      headers: { origin },
    });

    expect(write.status).toBe(404);
    expect(write.headers.get("access-control-allow-origin")).toBeNull();
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
  });
});
