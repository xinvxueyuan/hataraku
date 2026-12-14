import { describe, expect, it } from "vite-plus/test";

process.env.BETTER_AUTH_SECRET = "x".repeat(32);

process.env.BETTER_AUTH_URL = "http://localhost:3001";

process.env.DATABASE_URL =
  "postgres://postgres:postgres@localhost:5432/hataraku";

const { app } = await import("#src/app.ts");

describe("standalone API", () => {
  it("serves its reference document with public CORS", async () => {
    const response = await app.request("/api", {
      headers: { origin: "https://example.com" },
    });

    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(body).toContain("<html");
  });

  it("marks the first-party RPC transport as non-cacheable", async () => {
    const response = await app.request("/rpc/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
