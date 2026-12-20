import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";

type UpdateProfileInput = Parameters<
  Awaited<ReturnType<typeof signUp>>["client"]["site"]["updateProfile"]
>[0];

const visit = async (browser: Browser, path: string) => {
  await browser.goto(path, { waitUntil: "networkidle" });
};

const profile = (hero: UpdateProfileInput["hero"]): UpdateProfileInput => ({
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
  hero,
  name: "E2E 站点",
  nameEn: "",
  social: {},
  tagline: "",
});

const rememberPage = async (browser: Browser) => {
  await browser.evaluate(() => {
    document.body.dataset.softNavigationMarker = "kept";

    return true;
  });
};

const completedSoftNavigation = async (browser: Browser) =>
  await browser.evaluate(
    () => document.body.dataset.softNavigationMarker === "kept"
  );

test("home entries keep the page state during internal navigation", async ({
  browser,
}) => {
  const { client } = await signUp();

  const base = profile({
    badge: "",
    cta: "浏览归档",
    ctaHref: "/blog/archive",
    description: "",
    meta: "",
    title: "",
  });

  await client.site.updateProfile(base);

  try {
    await visit(browser, "/");
    await rememberPage(browser);

    await browser
      .locator('[data-slot="module-tile"]')
      .filter({ hasText: "文档" })
      .first()
      .tap();

    await expect(browser).toHaveURL("/docs");
    expect(await completedSoftNavigation(browser)).toBe(true);

    await visit(browser, "/");
    await rememberPage(browser);

    await browser
      .locator('[data-slot="portal-hero"] a')
      .filter({ hasText: "最近文档" })
      .first()
      .tap();

    await expect(browser).toHaveURL(/\/docs\/[^/?#]+$/u);
    expect(await completedSoftNavigation(browser)).toBe(true);

    await visit(browser, "/");
    await rememberPage(browser);
    await browser.locator(".magnetic-link").tap();

    await expect(browser).toHaveURL("/blog/archive");
    expect(await completedSoftNavigation(browser)).toBe(true);
  } finally {
    await client.site.updateProfile(
      profile({ ...base.hero, cta: "", ctaHref: "" })
    );
  }
});

test("an external hero CTA keeps browser navigation", async ({ browser }) => {
  const { client } = await signUp();
  const externalHref = "https://example.invalid/hero";

  const base = profile({
    badge: "",
    cta: "外部入口",
    ctaHref: externalHref,
    description: "",
    meta: "",
    title: "",
  });

  await client.site.updateProfile(base);

  try {
    await visit(browser, "/");

    const result = await browser.evaluate(() => {
      const link = document.querySelector(".magnetic-link");

      if (!(link instanceof HTMLAnchorElement)) {
        throw new TypeError("The hero CTA is not an anchor.");
      }

      let preventedByPage = false;

      document.addEventListener(
        "click",
        (event) => {
          preventedByPage = event.defaultPrevented;
          event.preventDefault();
        },
        { once: true }
      );

      link.click();

      return {
        href: link.href,
        pathname: location.pathname,
        preventedByPage,
      };
    });

    expect(result).toEqual({
      href: externalHref,
      pathname: "/",
      preventedByPage: false,
    });
  } finally {
    await client.site.updateProfile(
      profile({ ...base.hero, cta: "", ctaHref: "" })
    );
  }
});
