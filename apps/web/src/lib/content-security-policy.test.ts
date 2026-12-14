import { describe, expect, it } from "vite-plus/test";

import { contentSecurityPolicy } from "#src/lib/content-security-policy.ts";

const directives = (policy: string) =>
  new Map(
    policy.split("; ").map((directive) => {
      const [name, ...values] = directive.split(" ");

      return [name, values];
    })
  );

const production = {
  development: false,
  nonce: "test-nonce",
  secure: false,
  turnstile: false,
};

describe(contentSecurityPolicy, () => {
  it("locks the document defaults", () => {
    const policy = directives(contentSecurityPolicy(production));

    expect({
      baseUri: policy.get("base-uri"),
      defaultSrc: policy.get("default-src"),
      formAction: policy.get("form-action"),
      frameAncestors: policy.get("frame-ancestors"),
      objectSrc: policy.get("object-src"),
    }).toStrictEqual({
      baseUri: ["'self'"],
      defaultSrc: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
    });
  });

  it("requires the request nonce without allowing a blanket https script source", () => {
    const policy = directives(contentSecurityPolicy(production));

    expect(policy.get("script-src")).toStrictEqual([
      "'self'",
      "'nonce-test-nonce'",
    ]);
    expect(policy.get("script-src-attr")).toStrictEqual(["'none'"]);
    expect(policy.get("frame-src")).toStrictEqual(["'none'"]);
    expect(policy.has("upgrade-insecure-requests")).toBeFalsy();
  });

  it("allows Cloudflare only when Turnstile is configured", () => {
    const policy = directives(
      contentSecurityPolicy({ ...production, turnstile: true })
    );

    expect(policy.get("script-src")).toStrictEqual([
      "'self'",
      "'nonce-test-nonce'",
      "https://challenges.cloudflare.com",
    ]);
    expect(policy.get("frame-src")).toStrictEqual([
      "https://challenges.cloudflare.com",
    ]);
  });

  it("upgrades insecure requests only on an HTTPS response", () => {
    expect(
      directives(contentSecurityPolicy({ ...production, secure: true })).has(
        "upgrade-insecure-requests"
      )
    ).toBeTruthy();
  });

  it("adds the dev transport and eval allowances without weakening production", () => {
    const policy = directives(
      contentSecurityPolicy({ ...production, development: true })
    );

    expect(policy.get("script-src")).toContain("'unsafe-eval'");
    expect(policy.get("img-src")).toStrictEqual([
      "'self'",
      "data:",
      "blob:",
      "https:",
      "http:",
    ]);
    expect(policy.get("connect-src")).toStrictEqual([
      "'self'",
      "https:",
      "http:",
      "ws:",
    ]);
    expect(policy.get("media-src")).toStrictEqual([
      "'self'",
      "blob:",
      "https:",
      "http:",
    ]);
  });
});
