import { describe, expect, it } from "vite-plus/test";

import { searchDocs } from "./search-docs.ts";

const docs = [
  {
    body: "正文说明如何运行 pnpm run ready。",
    description: "从本地门禁到线上的一次发布。",
    slug: "deploying",
    title: "发布与部署",
  },
  {
    body: "代码块、表格与锚点的写法。",
    description: "文档站的正文能力。",
    slug: "authoring",
    title: "写作与排版",
  },
  {
    body: "文章存在数据库里，文档存在版本控制里。",
    description: "内容模型。",
    slug: "content-model",
    title: "内容模型",
  },
];

describe(searchDocs, () => {
  it("ranks a title hit above a description hit and a body hit", () => {
    expect(searchDocs(docs, "发布").map((hit) => hit.slug)).toStrictEqual([
      "deploying",
    ]);
    expect(searchDocs(docs, "写作")[0]?.score).toBe(3);
    expect(searchDocs(docs, "表格")[0]?.score).toBe(1);
  });

  it("matches Latin queries case-insensitively", () => {
    expect(searchDocs(docs, "PNPM")[0]?.slug).toBe("deploying");
  });

  it("requires every whitespace-separated token across the searchable fields", () => {
    const hits = searchDocs(
      [
        {
          body: "先配置 API，再运行部署脚本。",
          description: "接口说明",
          slug: "spread",
          title: "上线",
        },
        {
          body: "这里只提到 API。",
          description: "接口说明",
          slug: "partial",
          title: "说明",
        },
      ],
      "API 部署"
    );

    expect(hits.map((hit) => hit.slug)).toStrictEqual(["spread"]);
    expect(hits[0]?.snippet).toContain("API");
    expect(hits[0]?.snippet).toContain("部署");
  });

  it("scores each token by the strongest field it appears in", () => {
    const hits = searchDocs(
      [
        {
          body: "API 说明",
          description: "",
          slug: "title-plus-body",
          title: "部署",
        },
        {
          body: "正文",
          description: "",
          slug: "title-only",
          title: "部署 API",
        },
      ],
      "API 部署"
    );

    expect(hits.map((hit) => hit.slug)).toStrictEqual([
      "title-only",
      "title-plus-body",
    ]);
    expect(hits[0]?.score).toBe(6);
    expect(hits[1]?.score).toBe(4);
  });

  it("returns a compact snippet around a body hit", () => {
    const [hit] = searchDocs(docs, "ready");

    expect(hit?.snippet).toContain("pnpm run ready");
  });

  it("never trims a snippet before the matched token", () => {
    const [hit] = searchDocs(
      [
        {
          body: `甲。API${"的".repeat(100)}部署`,
          description: "",
          slug: "long-token-gap",
          title: "长正文",
        },
      ],
      "API 部署"
    );

    expect(hit?.snippet).toContain("API");
  });

  it("strips list markers from the snippet", () => {
    const [hit] = searchDocs(
      [
        {
          body: "- 第一步是安装依赖\n- 第二步是运行 pnpm run ready",
          slug: "steps",
          title: "步骤",
        },
      ],
      "ready"
    );

    expect(hit?.snippet).not.toMatch(/^\s*-\s/u);
  });

  it("keeps inline code text in the snippet", () => {
    const [hit] = searchDocs(
      [
        {
          body: "详情页通过 `assetUrl` 解析对象 key。",
          slug: "media",
          title: "相册与照片",
        },
      ],
      "assetUrl"
    );

    expect(hit?.snippet).toContain("assetUrl");
  });

  it("keeps underscores in code identifiers", () => {
    const [hit] = searchDocs(
      [
        {
          body: "规范文档的 servers 由 `BETTER_AUTH_URL` 推导。",
          slug: "api",
          title: "API 使用指南",
        },
      ],
      "servers"
    );

    expect(hit?.snippet).toContain("BETTER_AUTH_URL");
  });

  it("strips real emphasis markers", () => {
    const [hit] = searchDocs(
      [
        {
          body: "这是 __强调__ 与 _重点_ 的说明。",
          slug: "emphasis",
          title: "说明",
        },
      ],
      "说明"
    );

    expect(hit?.snippet).toContain("强调");
    expect(hit?.snippet).toContain("重点");
    expect(hit?.snippet).not.toContain("__");
    expect(hit?.snippet).not.toContain("_");
  });

  it("renders emphasis across inline code as visible text", () => {
    const [hit] = searchDocs(
      [
        {
          body: "_use `x` now_ 说明。",
          slug: "emphasis-code",
          title: "说明",
        },
      ],
      "说明"
    );

    expect(hit?.snippet).toContain("use x now");
    expect(hit?.snippet).not.toContain("_");
  });

  it("searches admonition labels and bodies", () => {
    const [hit] = searchDocs(
      [
        {
          body: ":::note 注意标题\n提示内容\n:::\n\n正文说明。",
          slug: "admonition",
          title: "说明",
        },
      ],
      "提示内容"
    );

    expect(hit?.snippet).toContain("提示内容");
    expect(hit?.snippet).toContain("说明：注意标题");
  });

  it("keeps authored private-use text verbatim", () => {
    const sentinel = "\uE000";

    const [hit] = searchDocs(
      [
        {
          body: `前${sentinel}1\uE001后 \`A_B\` 说明。`,
          slug: "marker",
          title: "标记",
        },
      ],
      "说明"
    );

    expect(hit?.snippet).toContain(`前${sentinel}1\uE001后`);
    expect(hit?.snippet).toContain("A_B");
  });

  it("cleans a link that wraps inline code", () => {
    const [hit] = searchDocs(
      [
        {
          body: "[`label`](https://example.com) 说明。",
          slug: "link",
          title: "链接",
        },
      ],
      "说明"
    );

    expect(hit?.snippet).toContain("label");
    expect(hit?.snippet).not.toContain("](http");
  });

  it("does not leave a dangling backtick when the window cuts a code span", () => {
    const [hit] = searchDocs(
      [
        {
          body: `${"字".repeat(90)}\`ImageGallery\` 结构化数据。`,
          slug: "media",
          title: "相册",
        },
      ],
      "字字字"
    );

    expect(hit?.snippet).not.toContain("`");
    expect(hit?.snippet).toMatch(/…$/u);
  });

  it("treats an empty query as no matches", () => {
    expect(searchDocs(docs, "   ")).toStrictEqual([]);
  });

  it("caps the result list", () => {
    expect(searchDocs(docs, "文", 2)).toHaveLength(2);
  });
});
