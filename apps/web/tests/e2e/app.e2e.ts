import { test } from "@e2e-dev/web";
import type { Browser } from "@e2e-dev/web";
import { expect } from "e2e";
import type { Screen } from "e2e";

import { createTodo, password, signUp, uniqueEmail } from "../support/api.ts";

const visit = async (browser: Browser, path: string) => {
  await browser.goto(path, { waitUntil: "networkidle" });
};

// `browser.reload()` takes no `waitUntil`, so a reload is a visit to the current URL.
const reload = async (browser: Browser) => {
  await visit(browser, await browser.url());
};

const signUpThroughUi = async (browser: Browser, screen: Screen) => {
  await visit(browser, "/login");
  await screen.getByRole("button", { name: "没有账号？注册" }).tap();
  await screen.getByLabel("姓名").fill("Ada");
  await screen.getByLabel("邮箱").fill(uniqueEmail());
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "注册" }).tap();
  await expect(browser).toHaveURL("/todos");
};

test("the home page reports the API as connected", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/");

  await expect(screen.getByText("已连接")).toBeVisible();
});

test("visitors are sent to sign in before seeing todos", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/todos");

  await expect(browser).toHaveURL("/login?redirect=%2Ftodos");
  await expect(screen.getByRole("heading", { name: "登录" })).toBeVisible();
});

test("the skip link moves focus into a single main landmark", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/blog");
  await browser.keyboard.press("Tab");
  await expect(screen.getByRole("link", { name: "跳到正文" })).toBeFocused();
  await browser.keyboard.press("Enter");

  const landmarks = await browser.evaluate(() => ({
    activeId:
      document.activeElement instanceof HTMLElement
        ? document.activeElement.id
        : null,
    mainCount: document.querySelectorAll("main").length,
  }));

  expect(landmarks).toEqual({ activeId: "content", mainCount: 1 });
});

test("a new user signs up and manages todos that persist across reloads", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  const emptyState = screen.getByText("还没有待办。");
  await expect(emptyState).toBeVisible();

  await screen.getByLabel("新待办").fill("Buy milk");
  await screen.getByRole("button", { name: "添加" }).tap();
  const todo = screen.getByRole("checkbox", { name: "Buy milk" });
  await todo.tap();
  await expect(todo).toBeChecked();

  await reload(browser);
  await expect(todo).toBeChecked();

  await screen.getByRole("button", { name: "删除 Buy milk" }).tap();
  await expect(emptyState).toBeVisible();
});

test("an existing user signs in and returns to the page they asked for", async ({
  browser,
  screen,
}) => {
  const { email, client } = await signUp();
  await createTodo(client, "Existing todo");

  await visit(browser, "/todos");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();

  await expect(browser).toHaveURL("/todos");
  await expect(screen.getByText("Existing todo")).toBeVisible();
});

test("a wrong password is rejected", async ({ browser, screen }) => {
  const { email } = await signUp();

  await visit(browser, "/login");
  await screen.getByLabel("邮箱").fill(email);
  await screen.getByLabel("密码").fill("wrong-password");
  await screen.getByRole("main").getByRole("button", { name: "登录" }).tap();

  await expect(screen.getByRole("main").getByRole("alert")).toContainText(
    "邮箱或密码不正确"
  );
  await expect(browser).toHaveURL("/login");

  const error = screen.getByRole("main").getByRole("alert");
  await screen.getByLabel("密码").fill("still-wrong");
  await expect(error).toBeHidden();
});

test("signing out ends the session", async ({ browser, screen }) => {
  await signUpThroughUi(browser, screen);

  await screen.getByRole("button", { name: "Ada" }).tap();
  await screen.getByRole("menuitem", { name: "退出登录" }).tap();
  await expect(browser).toHaveURL("/");

  await visit(browser, "/todos");
  await expect(browser).toHaveURL("/login?redirect=%2Ftodos");
  await expect(screen.getByRole("heading", { name: "登录" })).toBeVisible();
});

test("changing a password clears stale validation before saving", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/password");

  const save = screen.getByRole("button", { name: "更新密码" });
  await expect(save).toBeEnabled();

  await screen.getByLabel("当前密码").fill(password);
  await screen.getByLabel("新密码").fill("new-correct-horse-battery");
  await screen.getByLabel("再输一次新密码").fill("different-password");
  await save.tap();

  const error = screen.getByRole("main").getByRole("alert");
  await expect(error).toContainText("两次输入的新密码不一致。");

  await screen.getByLabel("再输一次新密码").fill("new-correct-horse-battery");
  await expect(error).toBeHidden();

  await save.tap();
  await expect(screen.getByRole("main").getByRole("status")).toContainText(
    "密码已更新。"
  );
});

test("the API token leave confirmation keeps keyboard focus", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/api/new?step=5");

  const trigger = screen.getByRole("button", { name: "完成，返回列表" });
  const dialog = screen.getByRole("dialog");
  const cancel = screen.getByRole("button", { name: "留在这页" });
  const confirm = screen.getByRole("button", { name: "离开并返回列表" });

  await trigger.tap();
  await expect(dialog).toBeVisible();
  await expect(cancel).toBeFocused();

  await cancel.press("Tab");
  await expect(confirm).toBeFocused();

  await confirm.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("an API token can be created, shown once, and revoked safely", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  await visit(browser, "/settings/api/new");

  const next = screen.getByRole("button", { name: "下一步" });
  await next.tap();
  await expect(screen.getByText("名称不能为空。")).toBeVisible();

  await screen.getByLabel("名称").fill("浏览器流程");
  await next.tap();
  await next.tap();
  await expect(screen.getByText("至少选择一个作用域。")).toBeVisible();

  await screen.getByRole("checkbox").first().check();
  await next.tap();
  await next.tap();
  await screen.getByRole("button", { name: "确认创建" }).tap();

  await expect(
    screen.getByRole("heading", { name: "「浏览器流程」已创建" })
  ).toBeVisible();
  const token = await browser.locator("output code").textContent();
  expect(token).not.toBeNull();
  expect(token?.length ?? 0).toBeGreaterThan(20);

  await reload(browser);
  await expect(
    screen.getByRole("heading", { name: "令牌已创建" })
  ).toBeVisible();
  await expect(browser.locator("[data-slot=api-token-result]")).toBeHidden();

  await screen.getByRole("button", { name: "完成，返回列表" }).tap();
  await screen.getByRole("button", { name: "离开并返回列表" }).tap();
  await expect(browser).toHaveURL("/settings/api");

  const detailHref = await screen
    .getByRole("link", { name: "查看详情 →" })
    .getAttribute("href");

  expect(detailHref).toMatch(/^\/settings\/api\/[^/]+$/u);
  await visit(browser, detailHref ?? "/settings/api");
  const revoke = screen.getByRole("button", { name: "吊销令牌" });
  await revoke.tap();

  const dialog = screen.getByRole("alertdialog");
  const cancel = screen.getByRole("button", { name: "取消" });
  await expect(dialog).toBeVisible();
  await expect(cancel).toBeFocused();

  await browser.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(revoke).toBeFocused();
});

test("the dark theme survives a reload", async ({ browser, screen }) => {
  await visit(browser, "/");

  await screen.getByRole("button", { name: "切换主题" }).tap();
  await screen.getByRole("menuitemradio", { name: "深色" }).tap();
  const html = browser.locator("html");
  await expect(browser).toHaveClass(html, /\bdark\b/u);

  await reload(browser);
  await expect(browser).toHaveClass(html, /\bdark\b/u);
});

test("the mobile navigation survives enlarged text and returns focus", async ({
  browser,
  screen,
}) => {
  await browser.setViewport({ height: 720, width: 320 });
  await visit(browser, "/");
  await browser.evaluate(() => {
    document.documentElement.style.fontSize = "200%";

    return true;
  });

  const trigger = browser.locator("header details summary").last();
  await trigger.tap();

  const navigation = screen.getByRole("navigation", {
    name: "主导航（移动）",
  });

  await expect(navigation).toBeVisible();

  const layout = await browser.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));

  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);

  await browser.keyboard.press("Escape");
  await expect(navigation).toBeHidden();

  const focusReturned = await browser.evaluate(() => {
    const active = document.activeElement;

    return (
      active instanceof HTMLElement &&
      active.tagName === "SUMMARY" &&
      active.textContent?.includes("菜单")
    );
  });

  expect(focusReturned).toBeTruthy();
});

test("search updates the URL without replacing the user's query", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/search");
  const input = screen.getByLabel("搜索关键词");

  await input.fill("React");
  await expect(browser).toHaveURL("/search?q=React");
  await expect(screen.getByText(/找到 \d+ 条结果/u)).toBeVisible();
  await expect(input).toBeFocused();
});

test("an unusable password reset link explains the next step", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/reset-password?error=INVALID_TOKEN");

  await expect(
    screen.getByRole("heading", { name: "链接无法使用" })
  ).toBeVisible();
  await expect(screen.getByRole("link", { name: "忘记密码" })).toBeVisible();
});
