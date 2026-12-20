import { test } from "@e2e-dev/web";
import axe from "axe-core";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";
import { e2eBaseURL } from "../support/server.ts";

const AXE_RUN = `async (source) => {
  const script = document.createElement("script");
  script.nonce = document.querySelector("script[nonce]")?.nonce ?? "";
  script.textContent = source;
  document.head.append(script);

  if (!globalThis.axe) {
    throw new Error("axe-core did not load");
  }

  const result = await globalThis.axe.run(document, {
    runOnly: {
      type: "tag",
      values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
    },
  });

  return result.violations.map((violation) => ({
    help: violation.help,
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.length,
    targets: violation.nodes.slice(0, 3).map((node) => node.target),
  }));
}`;

test("public and admin templates have no automated accessibility violations", async ({
  browser,
  screen,
}) => {
  const { client, cookie } = await signUp();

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

  const post = await client.posts.create({
    bodyMd:
      '## 可访问性文章\n\n<h2 role="presentation">标题示例 H2</h2>\n\n<h6 role="presentation">标题示例 H6</h6>\n\n### 三级标题\n\n这段正文用来验证文章模板。',
    categoryName: "可访问性",
    categorySlug: "accessibility",
    publishedAt: "2026-01-01",
    status: "published",
    tagSlugs: ["a11y"],
    title: `可访问性测试 ${Date.now()}`,
  });

  const stamp = Date.now();
  const noteTag = `a11y-note-${stamp}`;

  const note = await client.content.micro.create({
    content: "可访问性测试微言。",
    published: true,
    tags: [noteTag],
  });

  const diary = await client.media.diary.create({
    content: "可访问性测试日记。",
    date: "2026-01-01",
    published: true,
    tags: ["a11y"],
    title: `可访问性日记 ${stamp}`,
  });

  const project = await client.content.projects.create({
    bodyMd: "## 可访问性项目\n\n这是项目正文。",
    description: "项目摘要",
    published: true,
    slug: `a11y-project-${stamp}`,
    title: `可访问性项目 ${stamp}`,
  });

  await client.content.changelog.create({
    changes: ["可访问性测试发布说明"],
    releasedAt: "2026-01-01",
    version: `a11y-${stamp}`,
  });

  const paths = [
    "/",
    "/about",
    "/albums",
    "/albums/e2e-album",
    "/blog",
    "/blog/archive",
    "/blog/taxonomy",
    `/blog/${post.slug ?? String(post.id)}`,
    "/changelog",
    "/diary",
    `/diary/${diary.slug}`,
    "/docs",
    "/docs/authoring",
    "/docs/getting-started",
    "/login",
    "/notes",
    `/notes/${note.slug}`,
    `/notes/tag/${encodeURIComponent(noteTag)}`,
    "/projects",
    `/projects/${project.slug}`,
    "/search?q=react",
    "/toolbox",
    "/toolbox/devices",
    "/toolbox/friends",
    "/toolbox/skills",
    "/toolbox/tools",
    "/settings/admin",
    "/settings/admin/posts/new",
    "/settings/admin/profile",
    "/settings/security",
    "/settings/password",
    "/todos",
  ];

  /* oxlint-disable no-await-in-loop -- the browser has one active tab, so audits run in order */
  for (const path of paths) {
    await browser.goto(path, { waitUntil: "networkidle" });

    const violations = await browser.evaluate(AXE_RUN, axe.source);

    expect({ path, violations }).toEqual({ path, violations: [] });
  }
  /* oxlint-enable no-await-in-loop */

  await browser.goto(`/notes/tag/${encodeURIComponent(noteTag)}`, {
    waitUntil: "networkidle",
  });
  await expect(screen.getByText("可访问性测试微言。")).toBeVisible();
});

test("dark public templates have no automated accessibility violations", async ({
  browser,
}) => {
  await browser.emulateMedia({ colorScheme: "dark" });

  /* oxlint-disable no-await-in-loop -- the browser has one active tab, so audits run in order */
  for (const path of ["/", "/blog", "/docs", "/notes", "/login"]) {
    await browser.goto(path, { waitUntil: "networkidle" });

    expect(
      await browser.evaluate(() =>
        document.documentElement.classList.contains("dark")
      )
    ).toBeTruthy();

    const violations = await browser.evaluate(AXE_RUN, axe.source);

    expect({ path, violations }).toEqual({ path, violations: [] });
  }
  /* oxlint-enable no-await-in-loop */
});

test("mobile public templates have no automated accessibility violations", async ({
  browser,
  screen,
}) => {
  await browser.setViewport({ height: 844, width: 390 });
  const { client } = await signUp();

  await client.posts.create({
    categoryName: "移动端可访问性",
    categorySlug: "mobile-accessibility",
    publishedAt: "2026-01-01",
    status: "published",
    tagSlugs: ["mobile-a11y"],
    title: `移动端可访问性文章 ${Date.now()}`,
  });

  /* oxlint-disable no-await-in-loop -- the browser has one active tab, so audits run in order */
  for (const path of ["/", "/blog", "/blog/archive", "/docs", "/login"]) {
    await browser.goto(path, { waitUntil: "networkidle" });

    const violations = await browser.evaluate(AXE_RUN, axe.source);

    expect({ path, violations }).toEqual({ path, violations: [] });

    if (path === "/blog/archive") {
      await expect(
        screen.getByRole("link", { name: "移动端可访问性" }).first()
      ).toBeVisible();
      await expect(
        screen.getByRole("link", { name: "#mobile-a11y" }).first()
      ).toBeVisible();

      const heights = await browser.evaluate(() => [
        document
          .querySelector(
            'a[href="/blog/taxonomy/category/mobile-accessibility"]'
          )
          ?.getBoundingClientRect().height ?? 0,
        document
          .querySelector('a[href="/blog/taxonomy/tag/mobile-a11y"]')
          ?.getBoundingClientRect().height ?? 0,
      ]);

      expect(heights[0]).toBeGreaterThanOrEqual(24);
      expect(heights[1]).toBeGreaterThanOrEqual(24);
    }
  }
  /* oxlint-enable no-await-in-loop */
});
