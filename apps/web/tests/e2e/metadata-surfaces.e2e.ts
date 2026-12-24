import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";

import { signUp } from "../support/api.ts";

const visit = async (browser: Browser, path: string) => {
  await browser.goto(path, { waitUntil: "networkidle" });
};

test("long UGC tags wrap without clipping or overflow at 320px", async ({
  browser,
}) => {
  await browser.setViewport({ height: 900, width: 320 });

  const { client } = await signUp();
  const stamp = Date.now();
  const tag = `${"w".repeat(30)}${String(stamp).slice(-8)}`;
  let projectId: string | undefined;
  let diaryId: string | undefined;
  let albumId: number | undefined;

  try {
    const project = await client.content.projects.create({
      bodyMd: "",
      published: true,
      publishedAt: "2099-01-01",
      slug: `long-tag-project-${stamp}`,
      tags: [tag],
      title: `长标签项目 ${stamp}`,
    });

    projectId = project.id;

    const diary = await client.media.diary.create({
      content: "长标签日记正文",
      date: "2099-01-01",
      published: true,
      slug: `long-tag-diary-${stamp}`,
      tags: [tag],
      title: `长标签日记 ${stamp}`,
    });

    diaryId = diary.id;

    const album = await client.media.albums.create({
      date: "2099-01-01",
      published: true,
      slug: `long-tag-album-${stamp}`,
      tags: [tag],
      title: `长标签相册 ${"x".repeat(40)}${stamp}`,
    });

    albumId = album.id;

    const surfaces = [
      { label: "project list", path: "/projects" },
      { label: "project detail", path: `/projects/${project.slug}` },
      { label: "diary list", path: "/diary" },
      {
        label: "diary detail",
        path: `/diary/${diary.slug ?? diary.id}`,
      },
      { label: "album list", path: "/albums" },
      {
        label: "album detail",
        path: `/albums/${album.slug ?? String(album.id)}`,
      },
    ];

    const failures: {
      clipped: boolean;
      label: string;
      outside: boolean;
      overflowWrap: string;
      pageClientWidth: number;
      pageOverflow: boolean;
      pageScrollWidth: number;
      whiteSpace: string;
      wrapped: boolean;
    }[] = [];

    /* oxlint-disable no-await-in-loop -- one browser tab visits each metadata surface in order */
    for (const surface of surfaces) {
      await visit(browser, surface.path);

      const layout = await browser.evaluate((wantedTag) => {
        const element = [...document.querySelectorAll("span")].find(
          (candidate) =>
            candidate.childElementCount === 0 &&
            candidate.textContent?.trim() === wantedTag &&
            candidate.getBoundingClientRect().width > 0
        );

        if (element === undefined) {
          return null;
        }

        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const page = document.documentElement;

        return {
          clientWidth: element.clientWidth,
          height: rect.height,
          left: rect.left,
          overflowWrap: style.overflowWrap,
          pageClientWidth: page.clientWidth,
          pageScrollWidth: page.scrollWidth,
          right: rect.right,
          scrollWidth: element.scrollWidth,
          whiteSpace: style.whiteSpace,
        };
      }, tag);

      if (layout === null) {
        failures.push({
          clipped: true,
          label: surface.label,
          outside: true,
          overflowWrap: "",
          pageClientWidth: 0,
          pageOverflow: true,
          pageScrollWidth: 0,
          whiteSpace: "",
          wrapped: false,
        });
        continue;
      }

      const failure = {
        clipped: layout.scrollWidth > layout.clientWidth + 1,
        label: surface.label,
        outside:
          layout.left < -0.5 || layout.right > layout.pageClientWidth + 0.5,
        overflowWrap: layout.overflowWrap,
        pageClientWidth: layout.pageClientWidth,
        pageOverflow: layout.pageScrollWidth > layout.pageClientWidth + 1,
        pageScrollWidth: layout.pageScrollWidth,
        whiteSpace: layout.whiteSpace,
        wrapped: layout.height > 24,
      };

      if (
        failure.clipped ||
        failure.outside ||
        failure.overflowWrap !== "anywhere" ||
        failure.pageOverflow ||
        failure.whiteSpace !== "normal" ||
        !failure.wrapped
      ) {
        failures.push(failure);
      }
    }
    /* oxlint-enable no-await-in-loop */

    expect(failures).toEqual([]);
  } finally {
    await Promise.allSettled([
      ...(projectId === undefined
        ? []
        : [client.content.projects.remove({ id: projectId })]),
      ...(diaryId === undefined
        ? []
        : [client.media.diary.remove({ id: diaryId })]),
      ...(albumId === undefined
        ? []
        : [client.media.albums.remove({ id: albumId })]),
    ]);
  }
});

test("whole-surface links keep one focus target and no nested controls", async ({
  browser,
}) => {
  const surfaces = [
    { path: "/albums", selector: "main a.surface-panel" },
    { path: "/docs", selector: "main a.content-row" },
    { path: "/toolbox", selector: "main a.content-row" },
  ];

  const failures: {
    controls: number;
    nested: number;
    path: string;
  }[] = [];

  /* oxlint-disable no-await-in-loop -- one browser tab visits each card surface in order */
  for (const surface of surfaces) {
    await visit(browser, surface.path);

    const cards = await browser.evaluate(
      (selector) =>
        [...document.querySelectorAll(selector)].map((card) => {
          const row = card.closest("li") ?? card;

          return {
            controls: row.querySelectorAll(
              "a, button, input, select, textarea, [tabindex]"
            ).length,
            nested: card.querySelectorAll(
              "a, button, input, select, textarea, [tabindex]"
            ).length,
          };
        }),
      surface.selector
    );

    if (cards.length === 0) {
      failures.push({ controls: 0, nested: 0, path: surface.path });
      continue;
    }

    for (const card of cards) {
      if (card.controls !== 1 || card.nested !== 0) {
        failures.push({ ...card, path: surface.path });
      }
    }
  }
  /* oxlint-enable no-await-in-loop */

  expect(failures).toEqual([]);
});

test("custom hover effects require a hover-capable pointer", async ({
  browser,
}) => {
  await visit(browser, "/");

  const findings = await browser.evaluate(() => {
    const targets = ["content-row", "action-button", "prose a"];
    const matches: { media: string[]; selector: string }[] = [];

    const walk = (rules: CSSRuleList, media: string[]) => {
      for (const rule of rules) {
        if (rule instanceof CSSMediaRule) {
          walk(rule.cssRules, [...media, rule.conditionText]);
        } else if (rule instanceof CSSStyleRule) {
          if (
            rule.selectorText.includes(":hover") &&
            targets.some((target) => rule.selectorText.includes(target))
          ) {
            matches.push({ media, selector: rule.selectorText });
          }

          walk(rule.cssRules, media);
        } else if (rule instanceof CSSGroupingRule) {
          walk(rule.cssRules, media);
        }
      }
    };

    for (const sheet of document.styleSheets) {
      walk(sheet.cssRules, []);
    }

    return matches;
  });

  for (const target of ["content-row", "action-button", "prose a"]) {
    expect(
      findings.some(({ selector }) => selector.includes(target))
    ).toBeTruthy();
  }

  expect(
    findings.filter(
      ({ media }) =>
        !media.some((condition) => /\(hover:\s*hover\)/u.test(condition))
    )
  ).toEqual([]);
});
