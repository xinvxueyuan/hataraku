import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";
import type { Locator } from "e2e";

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

interface DescriptionCase {
  fragments: readonly string[];
  locator: Locator;
  name: string;
}

const expectAccessibleDescriptions = async (
  browser: Browser,
  cases: readonly DescriptionCase[]
) => {
  const failures: string[] = [];

  /* oxlint-disable no-await-in-loop -- each control is read in document order */
  for (const entry of cases) {
    const describedBy = await entry.locator.getAttribute("aria-describedby");

    if (describedBy === null || describedBy.trim() === "") {
      failures.push(`${entry.name}: missing aria-describedby`);
      continue;
    }

    const targets = await browser.evaluate(
      (ids) =>
        ids
          .split(/\s+/u)
          .filter((id) => id !== "")
          .map((id) => {
            const element = document.querySelector(`#${CSS.escape(id)}`);

            return {
              id,
              text:
                element?.textContent?.replaceAll(/\s+/gu, " ").trim() ?? null,
            };
          }),
      describedBy
    );

    if (targets.length === 0) {
      failures.push(`${entry.name}: empty aria-describedby`);
      continue;
    }

    const unresolved = targets.filter(
      (target) => target.text === null || target.text === ""
    );

    if (unresolved.length > 0) {
      failures.push(
        `${entry.name}: unresolved ${unresolved.map((target) => target.id).join(", ")}`
      );
      continue;
    }

    const description = targets.map((target) => target.text ?? "").join(" ");

    for (const fragment of entry.fragments) {
      if (!description.includes(fragment)) {
        failures.push(
          `${entry.name}: description omitted "${fragment}" (got "${description}")`
        );
      }
    }
  }
  /* oxlint-enable no-await-in-loop */

  expect(failures).toEqual([]);
};

test("admin editor helper text is exposed as accessible descriptions", async ({
  browser,
  screen,
}) => {
  const { cookie } = await signUp();
  await setSessionCookies(browser, cookie);

  await visit(browser, "/settings/admin/posts/new");
  const postForm = screen.getByRole("main");
  await expectAccessibleDescriptions(browser, [
    {
      fragments: ["留空时地址是", "填写后优先使用别名"],
      locator: postForm.getByLabel("别名（可选）"),
      name: "post slug",
    },
    {
      fragments: ["先填写别名", "数字地址才会停止对外可见"],
      locator: postForm.getByRole("checkbox", { name: "仅别名可访问" }),
      name: "post slug-only",
    },
    {
      fragments: ["留空表示不分分类", "输入不存在的 slug 会新建该分类"],
      locator: postForm.getByLabel("分类"),
      name: "post category",
    },
    {
      fragments: ["用逗号分隔", "标签页地址是"],
      locator: postForm.getByLabel("标签"),
      name: "post tags",
    },
    {
      fragments: ["留空时首次发布会自动记为当天"],
      locator: postForm.getByLabel("发布日期"),
      name: "post date",
    },
  ]);

  await visit(browser, "/settings/admin/profile");
  const profileForm = screen.getByRole("main");
  await expectAccessibleDescriptions(browser, [
    {
      fragments: ["只接受 http(s) 地址", "留空即从「关于」页移除"],
      locator: profileForm.getByRole("group", { name: "社交链接" }),
      name: "social links fieldset",
    },
    {
      fragments: ["只接受 http(s) 地址", "留空即从「关于」页移除"],
      locator: profileForm.getByLabel("GitHub"),
      name: "social GitHub URL",
    },
    {
      fragments: ["默认关闭", "停用后不再加载脚本"],
      locator: profileForm.getByRole("group", { name: "站点统计" }),
      name: "analytics fieldset",
    },
    {
      fragments: ["默认关闭", "启用后"],
      locator: profileForm.getByRole("checkbox", { name: "启用统计" }),
      name: "analytics enabled",
    },
    {
      fragments: ["只接受 https", "「自建脚本」必须填这一项"],
      locator: profileForm.getByLabel("脚本地址（可选）"),
      name: "analytics script source",
    },
    {
      fragments: [
        "浏览器声明了 DNT 的访客不会加载脚本",
        "开发与测试环境不会向第三方发送任何数据",
      ],
      locator: profileForm.getByRole("checkbox", {
        name: "尊重 Do Not Track",
      }),
      name: "analytics DNT",
    },
  ]);
});
