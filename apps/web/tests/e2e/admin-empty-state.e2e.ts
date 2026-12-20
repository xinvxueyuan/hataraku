import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";
import { e2eBaseURL } from "../support/server.ts";

const FILTERED_COLLECTIONS = [
  "/settings/admin/albums",
  "/settings/admin/changelog",
  "/settings/admin/micro",
  "/settings/admin/posts",
  "/settings/admin/projects",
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

test("filtered collections share the admin empty-state surface", async ({
  browser,
}) => {
  await browser.setViewport({ height: 900, width: 1280 });
  await setOwnerSession(browser);

  const query = `no-such-admin-record-${Date.now()}`;

  const measured: {
    count: number;
    fontSize: string;
    inCard: boolean;
    paddingBottom: string;
    paddingLeft: string;
    paddingRight: string;
    paddingTop: string;
    path: string;
    text: string;
    textAlign: string;
  }[] = [];

  /* oxlint-disable no-await-in-loop -- each page is a separate server render */
  for (const path of FILTERED_COLLECTIONS) {
    await visit(browser, `${path}?q=${encodeURIComponent(query)}`);

    const state = await browser.evaluate(() => {
      const emptyStates = [
        ...document.querySelectorAll<HTMLElement>(
          '[data-slot="admin-empty-state"]'
        ),
      ];

      const [empty] = emptyStates;

      if (empty === undefined) {
        return null;
      }

      const card = empty.closest('[data-slot="card"]');
      const style = getComputedStyle(empty);

      return {
        count: emptyStates.length,
        fontSize: style.fontSize,
        inCard: card !== null,
        paddingBottom: style.paddingBottom,
        paddingLeft: style.paddingLeft,
        paddingRight: style.paddingRight,
        paddingTop: style.paddingTop,
        text: empty.textContent?.trim() ?? "",
        textAlign: style.textAlign,
      };
    });

    if (state === null) {
      throw new Error(`No empty state found for ${path}.`);
    }

    measured.push({ ...state, path });
  }
  /* oxlint-enable no-await-in-loop */

  const invalid = measured.filter(
    (entry) =>
      entry.count !== 1 || !entry.inCard || !entry.text.startsWith("没有匹配的")
  );

  const signatures = measured.map((entry) =>
    [
      entry.fontSize,
      entry.paddingTop,
      entry.paddingRight,
      entry.paddingBottom,
      entry.paddingLeft,
      entry.textAlign,
    ].join("|")
  );

  expect(invalid).toEqual([]);
  expect(signatures.length).toBe(FILTERED_COLLECTIONS.length);
  expect(signatures.every((value) => value === signatures[0])).toBe(true);
});
