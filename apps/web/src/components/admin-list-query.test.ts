import { describe, expect, it } from "vite-plus/test";

import { readAdminPage } from "./admin-list-query.ts";

describe(readAdminPage, () => {
  it("reads a positive safe integer and falls back to 1 otherwise", () => {
    expect(readAdminPage("3")).toBe(3);
    expect(readAdminPage("0")).toBe(1);
    expect(readAdminPage("abc")).toBe(1);
    expect(readAdminPage("9007199254740992")).toBe(1);
    expect(readAdminPage("1e21")).toBe(1);
  });

  it("reads the first page from a repeated key", () => {
    expect(readAdminPage(["2", "5"])).toBe(2);
  });
});
