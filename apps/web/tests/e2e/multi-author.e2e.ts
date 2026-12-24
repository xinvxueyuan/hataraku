import { test } from "@e2e-dev/web";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";
import { e2eBaseURL } from "../support/server.ts";

test("author pages, bylines, search and feeds describe the published author", async ({
  browser,
  screen,
}) => {
  const { client } = await signUp();

  const post = await client.posts.create({
    bodyMd: "公开正文",
    status: "published",
    title: `作者作品 ${crypto.randomUUID()}`,
  });

  const author = await client.authors.byUserId({
    userId: post.authorIds[0] ?? "",
  });

  if (author === null) {
    throw new Error("Missing author profile");
  }

  await browser.goto(`/blog/${post.id}`, { waitUntil: "networkidle" });
  await expect(
    screen.getByRole("link", { name: author.displayName }).first()
  ).toBeVisible();
  await browser.goto(`/authors/${author.slug}`, { waitUntil: "networkidle" });
  await expect(
    screen.getByRole("heading", { name: author.displayName })
  ).toBeVisible();
  await expect(screen.getByRole("link", { name: post.title })).toBeVisible();
  await browser.goto(`/search?q=${encodeURIComponent(author.displayName)}`, {
    waitUntil: "networkidle",
  });
  await expect(
    screen.getByRole("link", { name: author.displayName }).first()
  ).toBeVisible();
  const feed = await fetch(`${e2eBaseURL}/authors/${author.slug}/feed.json`);
  expect(feed.status).toBe(200);
  const etag = feed.headers.get("etag");
  expect(etag).not.toBeNull();

  const revalidated = await fetch(
    `${e2eBaseURL}/authors/${author.slug}/feed.json`,
    {
      headers: { "if-none-match": etag ?? "" },
    }
  );

  expect(revalidated.status).toBe(304);
  expect(await feed.text()).toContain(post.title);
});

test("the observatory supports keyboard navigation at narrow widths", async ({
  browser,
  screen,
}) => {
  await browser.setViewport({ height: 700, width: 320 });
  await browser.goto("/", { waitUntil: "networkidle" });
  await browser.keyboard.press("Tab");
  await expect(screen.getByRole("link", { name: "跳到正文" })).toBeFocused();
  await screen
    .getByRole("button", { name: "下一观测视图" })
    .press("ArrowRight");
  await expect(screen.getByText("02 / 轨迹")).toBeVisible();
  await screen.getByRole("button", { name: "下一观测视图" }).tap();
  await expect(screen.getByText("03 / 坐标")).toBeVisible();
  expect(
    await browser.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth
    )
  ).toBe(true);
});

test("editing a post protects unsaved changes", async ({ browser, screen }) => {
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
  await browser.goto("/settings/admin/posts/new", { waitUntil: "networkidle" });
  await screen.getByLabel("标题").fill("未保存的修改");
  expect(
    await browser.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);

      return event.defaultPrevented;
    })
  ).toBe(true);
});
