import { describe, expect, it } from "vite-plus/test";

import { conditionalTextResponse } from "./conditional-text-response.ts";

const options = {
  cacheControl: "public, max-age=0, s-maxage=1800",
  contentType: "application/xml; charset=utf-8",
};

const get = (ifNoneMatch?: string): Request =>
  new Request(
    "https://blog.example.com/rss.xml",
    ifNoneMatch === undefined
      ? undefined
      : { headers: { "if-none-match": ifNoneMatch } }
  );

describe(conditionalTextResponse, () => {
  it("returns the body with a strong ETag and response headers", async () => {
    const response = conditionalTextResponse(get(), "<rss />", options);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(options.contentType);
    expect(response.headers.get("cache-control")).toBe(options.cacheControl);
    expect(response.headers.get("etag")).toMatch(/^"[A-Za-z0-9_-]+"$/u);
    await expect(response.text()).resolves.toBe("<rss />");
  });

  it("merges extra headers with the conditional headers", async () => {
    const response = conditionalTextResponse(get(), "<rss />", {
      ...options,
      extraHeaders: { "access-control-allow-origin": "*" },
    });

    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("etag")).toMatch(/^"[A-Za-z0-9_-]+"$/u);
    await expect(response.text()).resolves.toBe("<rss />");
  });

  it("answers 304 when If-None-Match matches strongly, weakly, in a list, or as a wildcard", async () => {
    const first = conditionalTextResponse(get(), "<rss />", options);
    const etag = first.headers.get("etag") ?? "";

    const results = await Promise.all(
      [etag, `W/${etag}`, `"other", ${etag}`, "*"].map(async (header) => {
        const response = conditionalTextResponse(
          get(header),
          "<rss />",
          options
        );

        return { response, text: await response.text() };
      })
    );

    for (const { response, text } of results) {
      expect(response.status).toBe(304);
      expect(text).toBe("");
      expect(response.headers.get("etag")).toBe(etag);
    }
  });

  it("returns the new body when the validator no longer matches", async () => {
    const response = conditionalTextResponse(
      get('"stale"'),
      "<rss />",
      options
    );

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe("<rss />");
  });
});
