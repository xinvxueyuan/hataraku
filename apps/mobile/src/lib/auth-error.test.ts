import { describe, expect, it } from "vite-plus/test";

import { readableAuthFailure } from "#src/lib/auth-error.ts";

describe(readableAuthFailure, () => {
  it("keeps credential failures indistinguishable", () => {
    expect(
      readableAuthFailure({
        code: "INVALID_EMAIL_OR_PASSWORD",
        message: "Invalid email or password",
      })
    ).toBe("邮箱或密码不正确。");
    expect(readableAuthFailure({ message: "Invalid email or password." })).toBe(
      "邮箱或密码不正确。"
    );
  });

  it("explains that an existing account should sign in", () => {
    expect(
      readableAuthFailure({
        code: "USER_ALREADY_EXISTS",
        message: "User already exists",
      })
    ).toBe("这个邮箱已经注册，请直接登录。");
  });

  it("falls back through message, status text and a generic failure", () => {
    expect(
      readableAuthFailure({
        message: "服务暂时不可用",
        statusText: "Service Unavailable",
      })
    ).toBe("服务暂时不可用");
    expect(readableAuthFailure({ statusText: "Service Unavailable" })).toBe(
      "Service Unavailable"
    );
    expect(readableAuthFailure({})).toBe("操作失败，请稍后再试。");
  });

  it("explains two-factor verification failures in Chinese", () => {
    expect(readableAuthFailure({ code: "INVALID_CODE" })).toBe(
      "验证码不正确，请重新输入。"
    );
    expect(readableAuthFailure({ message: "Invalid backup code" })).toBe(
      "验证码不正确，请重新输入。"
    );
    expect(
      readableAuthFailure({ code: "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE" })
    ).toBe("验证码尝试次数过多，请重新获取验证码。");
    expect(readableAuthFailure({ code: "ACCOUNT_TEMPORARILY_LOCKED" })).toBe(
      "尝试次数过多，请稍后再试。"
    );
  });
});
