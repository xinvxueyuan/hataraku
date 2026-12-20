import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";
import { e2eBaseURL } from "../support/server.ts";

const CREATE_PAGES = [
  {
    href: "/settings/admin/albums/new",
    label: "新建",
    path: "/settings/admin/albums",
  },
  {
    href: "/settings/admin/changelog/new",
    label: "新建",
    path: "/settings/admin/changelog",
  },
  {
    href: "/settings/admin/devices/new",
    label: "新建",
    path: "/settings/admin/devices",
  },
  {
    href: "/settings/admin/diary/new",
    label: "新建",
    path: "/settings/admin/diary",
  },
  {
    href: "/settings/admin/friends/new",
    label: "新建",
    path: "/settings/admin/friends",
  },
  {
    href: "/settings/admin/micro/new",
    label: "新建",
    path: "/settings/admin/micro",
  },
  {
    href: "/settings/admin/posts/new",
    label: "新建文章",
    path: "/settings/admin/posts",
  },
  {
    href: "/settings/admin/projects/new",
    label: "新建",
    path: "/settings/admin/projects",
  },
  {
    href: "/settings/admin/skills/new",
    label: "新建",
    path: "/settings/admin/skills",
  },
  {
    href: "/settings/admin/timeline/new",
    label: "新建",
    path: "/settings/admin/timeline",
  },
  {
    href: "/settings/admin/tools/new",
    label: "新建",
    path: "/settings/admin/tools",
  },
  {
    href: "/settings/api/new",
    label: "新建令牌",
    path: "/settings/api",
  },
] as const;

const visit = async (browser: Browser, path: string) => {
  await browser.goto(path, { waitUntil: "networkidle" });
};

const setOwnerSession = async (browser: Browser) => {
  const { cookie } = await signUp();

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
};

test("settings collections share one create button on desktop", async ({
  browser,
}) => {
  await browser.setViewport({ height: 900, width: 1280 });
  await setOwnerSession(browser);

  const measured: {
    count: number;
    dataSlot: string | null;
    expectedHref: string;
    expectedLabel: string;
    height: number;
    href: string | null;
    label: string;
    path: string;
  }[] = [];

  /* oxlint-disable no-await-in-loop -- each page is a separate server render */
  for (const page of CREATE_PAGES) {
    await visit(browser, page.path);

    const state = await browser.evaluate(() => {
      const links = [
        ...document.querySelectorAll<HTMLAnchorElement>('a[href$="/new"]'),
      ];

      const [link] = links;

      return {
        count: links.length,
        dataSlot: link?.dataset.slot ?? null,
        height: link?.getBoundingClientRect().height ?? 0,
        href: link?.getAttribute("href") ?? null,
        label: link?.textContent?.trim() ?? "",
      };
    });

    measured.push({
      ...state,
      expectedHref: page.href,
      expectedLabel: page.label,
      path: page.path,
    });
  }
  /* oxlint-enable no-await-in-loop */

  const unexpected = measured.filter(
    (entry) =>
      entry.count !== 1 ||
      entry.dataSlot !== "admin-create-link" ||
      entry.href !== entry.expectedHref ||
      entry.label !== entry.expectedLabel
  );

  expect(unexpected).toEqual([]);

  const heights = [...new Set(measured.map((entry) => entry.height))];

  expect(heights.length).toBe(1);
  expect(heights[0]).toBeGreaterThanOrEqual(36);
});

test("settings create buttons do not overflow a narrow viewport", async ({
  browser,
}) => {
  await browser.setViewport({ height: 844, width: 390 });
  await setOwnerSession(browser);

  const failures: {
    clientWidth: number;
    count: number;
    dataSlot: string | null;
    href: string | null;
    outside: boolean;
    path: string;
    scrollWidth: number;
  }[] = [];

  /* oxlint-disable no-await-in-loop -- each page is a separate server render */
  for (const page of CREATE_PAGES) {
    await visit(browser, page.path);

    const state = await browser.evaluate(() => {
      const links = [
        ...document.querySelectorAll<HTMLAnchorElement>('a[href$="/new"]'),
      ];

      const [link] = links;
      const rect = link?.getBoundingClientRect();

      return {
        clientWidth: document.documentElement.clientWidth,
        count: links.length,
        dataSlot: link?.dataset.slot ?? null,
        href: link?.getAttribute("href") ?? null,
        outside:
          rect === undefined ||
          rect.left < -0.5 ||
          rect.right > document.documentElement.clientWidth + 0.5,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });

    if (
      state.count !== 1 ||
      state.dataSlot !== "admin-create-link" ||
      state.href !== page.href ||
      state.outside ||
      state.scrollWidth > state.clientWidth
    ) {
      failures.push({ ...state, path: page.path });
    }
  }
  /* oxlint-enable no-await-in-loop */

  expect(failures).toEqual([]);
});

test("the posts create button opens the new-post editor", async ({
  browser,
}) => {
  await browser.setViewport({ height: 900, width: 1280 });
  await setOwnerSession(browser);
  await visit(browser, "/settings/admin/posts");

  await browser.locator('a[href="/settings/admin/posts/new"]').tap();

  await expect(browser).toHaveURL("/settings/admin/posts/new");
});
