import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";
import { e2eBaseURL } from "../support/server.ts";

const visit = async (browser: Browser, path: string) => {
  await browser.goto(path, { waitUntil: "networkidle" });
};

const setSessionCookies = async (browser: Browser, cookie: string) => {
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

interface FontExpectation {
  expected: string;
  name: string;
  selector: string;
}

const fontFailures = async (
  browser: Browser,
  expectations: readonly FontExpectation[]
): Promise<string[]> => {
  const measurements = await browser.evaluate(
    (entries) =>
      entries.map(({ name, selector }) => {
        const element = document.querySelector(selector);

        return {
          fontSize:
            element === null ? null : getComputedStyle(element).fontSize,
          name,
        };
      }),
    expectations.map(({ name, selector }) => ({ name, selector }))
  );

  return expectations.flatMap((entry, index) => {
    const fontSize = measurements[index]?.fontSize ?? null;

    return fontSize === entry.expected
      ? []
      : [
          `${entry.name}: expected ${entry.expected}, got ${fontSize ?? "missing"}`,
        ];
  });
};

test("admin field surfaces keep mobile controls at 16px and restore desktop sizes", async ({
  browser,
}) => {
  const { cookie } = await signUp();
  await setSessionCookies(browser, cookie);
  const failures: string[] = [];

  await browser.setViewport({ height: 844, width: 390 });

  await visit(browser, "/settings/admin/posts/new");
  failures.push(
    ...(await fontFailures(browser, [
      { expected: "16px", name: "post title", selector: "#post-title" },
      {
        expected: "16px",
        name: "post description",
        selector: "#post-description",
      },
      {
        expected: "16px",
        name: "post cover file",
        selector: 'input[type="file"]',
      },
      {
        expected: "16px",
        name: "post cover key",
        selector: 'input[placeholder="对象 key，上传后自动填入"]',
      },
    ]))
  );

  await visit(browser, "/settings/admin/profile");
  failures.push(
    ...(await fontFailures(browser, [
      { expected: "16px", name: "site name", selector: "#site-name" },
      {
        expected: "16px",
        name: "site description",
        selector: "#site-description",
      },
      {
        expected: "16px",
        name: "analytics provider",
        selector: "#analytics-provider",
      },
    ]))
  );

  await browser.setViewport({ height: 900, width: 1280 });

  await visit(browser, "/settings/admin/posts/new");
  failures.push(
    ...(await fontFailures(browser, [
      {
        expected: "14px",
        name: "desktop post title",
        selector: "#post-title",
      },
      {
        expected: "14px",
        name: "desktop post description",
        selector: "#post-description",
      },
      {
        expected: "12px",
        name: "desktop post cover file",
        selector: 'input[type="file"]',
      },
      {
        expected: "12px",
        name: "desktop post cover key",
        selector: 'input[placeholder="对象 key，上传后自动填入"]',
      },
    ]))
  );

  await visit(browser, "/settings/admin/profile");
  failures.push(
    ...(await fontFailures(browser, [
      {
        expected: "14px",
        name: "desktop site name",
        selector: "#site-name",
      },
      {
        expected: "14px",
        name: "desktop site description",
        selector: "#site-description",
      },
      {
        expected: "14px",
        name: "desktop analytics provider",
        selector: "#analytics-provider",
      },
    ]))
  );

  expect(failures).toEqual([]);
});

test("admin editor forms stay within 320 and 390 pixel viewports", async ({
  browser,
}) => {
  const { cookie } = await signUp();
  await setSessionCookies(browser, cookie);

  const failures: {
    clientWidth: number;
    controlCount: number;
    controls: { id: string; left: number; right: number; width: number }[];
    formPresent: boolean;
    path: string;
    scrollWidth: number;
    width: number;
  }[] = [];

  /* oxlint-disable no-await-in-loop -- each viewport and page is measured in sequence */
  for (const width of [320, 390]) {
    await browser.setViewport({ height: 844, width });

    for (const path of [
      "/settings/admin/posts/new",
      "/settings/admin/profile",
    ]) {
      await visit(browser, path);

      const measurement = await browser.evaluate(() => {
        const root = document.documentElement;

        const controls = [
          ...document.querySelectorAll<HTMLElement>(
            "form input, form textarea, form select"
          ),
        ];

        const overflowing = controls.flatMap((control) => {
          const rect = control.getBoundingClientRect();
          const visible = rect.width > 0 && rect.height > 0;

          const outside =
            rect.left < -0.5 || rect.right > root.clientWidth + 0.5;

          return visible && outside
            ? [
                {
                  id:
                    control.id === ""
                      ? (control.getAttribute("aria-label") ?? control.tagName)
                      : control.id,
                  left: rect.left,
                  right: rect.right,
                  width: rect.width,
                },
              ]
            : [];
        });

        return {
          clientWidth: root.clientWidth,
          controlCount: controls.length,
          controls: overflowing,
          formPresent: document.querySelector("form") !== null,
          scrollWidth: root.scrollWidth,
        };
      });

      if (
        !measurement.formPresent ||
        measurement.controlCount === 0 ||
        measurement.scrollWidth > measurement.clientWidth ||
        measurement.controls.length > 0
      ) {
        failures.push({ path, width, ...measurement });
      }
    }
  }
  /* oxlint-enable no-await-in-loop */

  expect(failures).toEqual([]);
});
