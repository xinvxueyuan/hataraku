import { afterAll, describe, expect, it, vi } from "vite-plus/test";

const { default: robots } = await import("./robots.ts");

describe(robots, () => {
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it("names the configured host without a scheme and points at the sitemap", () => {
    vi.stubEnv("BETTER_AUTH_URL", "https://blog.example.com");

    const result = robots();

    expect(result.host).toBe("blog.example.com");
    expect(result.sitemap).toBe("https://blog.example.com/sitemap.xml");
    expect(result.rules).toStrictEqual({
      disallow: [
        "/login",
        "/forgot-password",
        "/reset-password",
        "/settings",
        "/todos",
        "/search",
        "/api/auth",
        "/turnstile",
      ],
      userAgent: "*",
    });
  });

  it("omits host and sitemap when no origin is configured", () => {
    vi.stubEnv("BETTER_AUTH_URL", "");

    const result = robots();

    expect(result.host).toBeUndefined();
    expect(result.sitemap).toBeUndefined();
    expect(result.rules).toBeDefined();
  });
});
