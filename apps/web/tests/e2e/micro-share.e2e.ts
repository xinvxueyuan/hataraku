import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";

const visit = async (browser: Browser, path: string) => {
  await browser.goto(path, { waitUntil: "networkidle" });
};

test("detail share actions stay inside their article at 320px", async ({
  browser,
}) => {
  await browser.setViewport({ height: 900, width: 320 });

  const { client } = await signUp();
  const stamp = Date.now();
  let postId: number | undefined;
  let projectId: string | undefined;
  let diaryId: string | undefined;
  let microId: string | undefined;

  try {
    const post = await client.posts.create({
      bodyMd: "分享归属文章正文",
      publishedAt: "2026-01-01",
      status: "published",
      title: `分享归属文章 ${stamp}`,
    });

    postId = post.id;

    const project = await client.content.projects.create({
      bodyMd: "分享归属项目正文",
      published: true,
      slug: `share-owner-project-${stamp}`,
      title: `分享归属项目 ${stamp}`,
    });

    projectId = project.id;

    const diary = await client.media.diary.create({
      content: "分享归属日记正文",
      date: "2026-01-01",
      published: true,
      slug: `share-owner-diary-${stamp}`,
      title: `分享归属日记 ${stamp}`,
    });

    diaryId = diary.id;

    const micro = await client.content.micro.create({
      content: `分享归属微言 ${stamp}`,
      published: true,
      slug: `share-owner-note-${stamp}`,
    });

    microId = micro.id;

    const microSlug = micro.slug ?? micro.id;

    const surfaces = [
      {
        expectedArticleId: "",
        label: "blog",
        path: `/blog/${post.slug ?? String(post.id)}`,
      },
      {
        expectedArticleId: "",
        label: "project",
        path: `/projects/${project.slug}`,
      },
      {
        expectedArticleId: "",
        label: "diary",
        path: `/diary/${diary.slug}`,
      },
      {
        expectedArticleId: microSlug,
        label: "micro",
        path: `/notes/${microSlug}`,
      },
    ];

    const failures: {
      articleId: string | null;
      count: number;
      inside: number;
      label: string;
      outside: number;
      pageOverflow: boolean;
      visible: boolean;
    }[] = [];

    /* oxlint-disable no-await-in-loop -- one browser tab visits each share surface in order */
    for (const surface of surfaces) {
      await visit(browser, surface.path);

      const placement = await browser.evaluate(() => {
        const page = document.documentElement;

        const shares = [
          ...document.querySelectorAll('[data-slot="share-actions"]'),
        ];

        const positioned = shares.map(
          (share) => share.closest("article") !== null
        );

        return {
          articleId: shares[0]?.closest("article")?.id ?? null,
          count: shares.length,
          inside: positioned.filter(Boolean).length,
          outside: positioned.filter((inside) => !inside).length,
          pageOverflow: page.scrollWidth > page.clientWidth,
          visible: shares.every((share) => {
            const rect = share.getBoundingClientRect();

            return rect.width > 0 && rect.height > 0;
          }),
        };
      });

      if (
        placement.count !== 1 ||
        placement.inside !== 1 ||
        placement.outside !== 0 ||
        !placement.visible ||
        placement.pageOverflow ||
        (surface.expectedArticleId !== "" &&
          placement.articleId !== surface.expectedArticleId)
      ) {
        failures.push({ ...placement, label: surface.label });
      }
    }
    /* oxlint-enable no-await-in-loop */

    expect(failures).toEqual([]);
  } finally {
    await Promise.allSettled([
      ...(postId === undefined ? [] : [client.posts.remove({ id: postId })]),
      ...(projectId === undefined
        ? []
        : [client.content.projects.remove({ id: projectId })]),
      ...(diaryId === undefined
        ? []
        : [client.media.diary.remove({ id: diaryId })]),
      ...(microId === undefined
        ? []
        : [client.content.micro.remove({ id: microId })]),
    ]);
  }
});
