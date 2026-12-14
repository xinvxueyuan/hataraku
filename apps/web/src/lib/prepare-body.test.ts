import { describe, expect, it } from "vite-plus/test";

import { prepareBody } from "#src/lib/prepare-body.ts";

describe(prepareBody, () => {
  it("removes the first heading that repeats the page title", () => {
    const body = "# 上手\n\n## 技术栈\n\n正文。";

    expect(prepareBody(body, "上手")).toBe("\n## 技术栈\n\n正文。");
  });

  it("demotes every other h1 so the page keeps one h1", () => {
    const body = "# 另一段\n\n## 小节\n\n# 第三次\n";

    expect(prepareBody(body, "上手")).toBe(
      "## 另一段\n\n## 小节\n\n## 第三次\n"
    );
  });

  it("leaves headings inside fenced code untouched", () => {
    const body = "```sh\n# not a heading\necho ok\n```\n\n# 标题\n";

    expect(prepareBody(body, "上手")).toBe(
      "```sh\n# not a heading\necho ok\n```\n\n## 标题\n"
    );
  });

  it("matches a tildes fence and preserves indentation while demoting", () => {
    const body = "~~~md\n# inside\n~~~\n\n   # 缩进标题\n";

    expect(prepareBody(body, "上手")).toBe(
      "~~~md\n# inside\n~~~\n\n   ## 缩进标题\n"
    );
  });

  it("returns a body that has no headings unchanged", () => {
    const body = "只是正文。\n\n- 一条列表\n";

    expect(prepareBody(body, "上手")).toBe(body);
  });
});
