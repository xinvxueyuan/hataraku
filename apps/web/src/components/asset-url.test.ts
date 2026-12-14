import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { absoluteMediaUrl, assetUrl, isMediaUrl } from "./asset-url.ts";

const original = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;

describe(assetUrl, () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL = "https://cdn.example.com/";
  });

  afterEach(() => {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_MEDIA_BASE_URL = original;
    }
  });

  it("joins a bare object key to the configured media host", () => {
    expect(assetUrl("albums/japan/1.webp")).toBe(
      "https://cdn.example.com/albums/japan/1.webp"
    );
  });

  it("passes absolute and site-relative URLs through", () => {
    expect(assetUrl("https://other.example.com/a.webp")).toBe(
      "https://other.example.com/a.webp"
    );
    expect(assetUrl("/local/a.webp")).toBe("/local/a.webp");
  });

  it("identifies only URLs on the configured host as optimizable", () => {
    expect(isMediaUrl("https://cdn.example.com/albums/1.webp")).toBeTruthy();
    expect(isMediaUrl("https://other.example.com/albums/1.webp")).toBeFalsy();
    expect(isMediaUrl("https://cdn.example.com.evil.test/1.webp")).toBeFalsy();
  });

  it("returns null for an empty key and for a bare key with no host", () => {
    process.env.NEXT_PUBLIC_MEDIA_BASE_URL = "";

    expect(assetUrl("")).toBeNull();
    expect(assetUrl("albums/1.webp")).toBeNull();
  });
});

describe(absoluteMediaUrl, () => {
  it("keeps absolute URLs and gives relative URLs a scheme and host", () => {
    expect(
      absoluteMediaUrl("https://site.example", "https://cdn.example/a.webp")
    ).toBe("https://cdn.example/a.webp");
    expect(
      absoluteMediaUrl("https://site.example", "//cdn.example/a.webp")
    ).toBe("https://cdn.example/a.webp");
    expect(absoluteMediaUrl("https://site.example", "/uploads/a.webp")).toBe(
      "https://site.example/uploads/a.webp"
    );
    expect(absoluteMediaUrl("https://site.example", "uploads/a.webp")).toBe(
      "https://site.example/uploads/a.webp"
    );
    expect(absoluteMediaUrl("https://site.example", null)).toBeNull();
  });
});
