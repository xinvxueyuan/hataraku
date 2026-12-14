import { describe, expect, it } from "vite-plus/test";

import { settingsTitleFor } from "./settings-title.ts";

describe(settingsTitleFor, () => {
  it("names the admin index and each admin section", () => {
    expect(settingsTitleFor("/settings/admin")).toBe("写作后台");
    expect(settingsTitleFor("/settings/admin/posts")).toBe("文章");
    expect(settingsTitleFor("/settings/admin/posts/new")).toBe("文章");
    expect(settingsTitleFor("/settings/admin/posts/123")).toBe("文章");
  });

  it("names the account and integration sections", () => {
    expect(settingsTitleFor("/settings/api")).toBe("API 令牌");
    expect(settingsTitleFor("/settings/api/new")).toBe("API 令牌");
    expect(settingsTitleFor("/settings/password")).toBe("修改密码");
    expect(settingsTitleFor("/settings/security")).toBe("安全");
    expect(settingsTitleFor("/settings/two-factor")).toBe("两步验证");
  });

  it("falls back for the bare and unknown settings paths", () => {
    expect(settingsTitleFor("/settings")).toBe("设置");
    expect(settingsTitleFor("/settings/admin/unknown")).toBe("写作后台");
    expect(settingsTitleFor("/settings/unknown")).toBe("设置");
    expect(settingsTitleFor("/elsewhere")).toBe("设置");
  });
});
