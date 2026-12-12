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
  await screen.getByRole("button", { name: "Need an account? Sign up" }).tap();
  await screen.getByLabel("Name").fill("Ada");
  await screen.getByLabel("Email").fill(uniqueEmail());
  await screen.getByLabel("Password").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "Sign up" }).tap();
  await expect(browser).toHaveURL("/todos");
};

test("the home page reports the API as connected", async ({
  browser,
  screen,
}) => {
  await visit(browser, "/");

  await expect(screen.getByText("Connected")).toBeVisible();
});

test("visitors are sent to sign in before seeing todos", async ({
  browser,
}) => {
  await visit(browser, "/todos");

  await expect(browser).toHaveURL("/login?redirect=%2Ftodos");
});

test("a new user signs up and manages todos that persist across reloads", async ({
  browser,
  screen,
}) => {
  await signUpThroughUi(browser, screen);
  const emptyState = screen.getByText("No todos yet.");
  await expect(emptyState).toBeVisible();

  await screen.getByLabel("New todo").fill("Buy milk");
  await screen.getByRole("button", { name: "Add" }).tap();
  const todo = screen.getByRole("checkbox", { name: "Buy milk" });
  await todo.tap();
  await expect(todo).toBeChecked();

  await reload(browser);
  await expect(todo).toBeChecked();

  await screen.getByRole("button", { name: "Delete Buy milk" }).tap();
  await expect(emptyState).toBeVisible();
});

test("an existing user signs in and returns to the page they asked for", async ({
  browser,
  screen,
}) => {
  const { email, client } = await signUp();
  await createTodo(client, "Existing todo");

  await visit(browser, "/todos");
  await screen.getByLabel("Email").fill(email);
  await screen.getByLabel("Password").fill(password);
  await screen.getByRole("main").getByRole("button", { name: "Sign in" }).tap();

  await expect(browser).toHaveURL("/todos");
  await expect(screen.getByText("Existing todo")).toBeVisible();
});

test("a wrong password is rejected", async ({ browser, screen }) => {
  const { email } = await signUp();

  await visit(browser, "/login");
  await screen.getByLabel("Email").fill(email);
  await screen.getByLabel("Password").fill("wrong-password");
  await screen.getByRole("main").getByRole("button", { name: "Sign in" }).tap();

  await expect(screen.getByRole("main").getByRole("alert")).toContainText(
    "Invalid email or password"
  );
  await expect(browser).toHaveURL("/login");

  const error = screen.getByRole("main").getByRole("alert");
  await screen.getByLabel("Password").fill("still-wrong");
  await expect(error).toBeHidden();
});

test("signing out ends the session", async ({ browser, screen }) => {
  await signUpThroughUi(browser, screen);

  await screen.getByRole("button", { name: "Ada" }).tap();
  await screen.getByRole("menuitem", { name: "Sign out" }).tap();
  await expect(browser).toHaveURL("/");

  await visit(browser, "/todos");
  await expect(browser).toHaveURL("/login?redirect=%2Ftodos");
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

test("the dark theme survives a reload", async ({ browser, screen }) => {
  await visit(browser, "/");

  await screen.getByRole("button", { name: "Toggle theme" }).tap();
  await screen.getByRole("menuitemradio", { name: "Dark" }).tap();
  const html = browser.locator("html");
  await expect(browser).toHaveClass(html, /\bdark\b/u);

  await reload(browser);
  await expect(browser).toHaveClass(html, /\bdark\b/u);
});
