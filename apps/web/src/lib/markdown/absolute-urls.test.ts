import { describe, expect, it } from "vite-plus/test";

import { absolutizeMarkdownUrls } from "./absolute-urls.ts";

const base = "https://example.com/blog/7";

describe(absolutizeMarkdownUrls, () => {
  it("resolves inline links, images and reference definitions", () => {
    const markdown = [
      "[站内](/blog/archive) [相对](../about?feed=1)",
      '![示例](/images/example.webp "标题")',
      "",
      "[ref]: /docs/getting-started",
    ].join("\n");

    expect(absolutizeMarkdownUrls(markdown, base)).toBe(
      [
        "[站内](https://example.com/blog/archive) [相对](https://example.com/about?feed=1)",
        '![示例](https://example.com/images/example.webp "标题")',
        "",
        "[ref]: https://example.com/docs/getting-started",
      ].join("\n")
    );
  });

  it("resolves raw HTML href, src and srcSet candidates", () => {
    const markdown =
      '<img src="/images/a.webp" srcSet="data:image/webp;base64,AAAA 1x, /images/a-640.webp 640w, /images/a-1440.webp 1440w" /><a href = "/about">关于</a><IMG SRC=/x><img src = "/spaced.webp" srcset=/unquoted.webp />';

    expect(absolutizeMarkdownUrls(markdown, base)).toBe(
      '<img src="https://example.com/images/a.webp" srcSet="data:image/webp;base64,AAAA 1x, https://example.com/images/a-640.webp 640w, https://example.com/images/a-1440.webp 1440w" /><a href = "https://example.com/about">关于</a><IMG SRC=https://example.com/x><img src = "https://example.com/spaced.webp" srcset=https://example.com/unquoted.webp />'
    );
  });

  it("leaves absolute URLs, anchors, mailto and protocol-relative URLs alone", () => {
    const markdown =
      "[外部](https://other.example/a) [锚点](#start) [邮件](mailto:a@b.c) [协议](//cdn.example/a)";

    expect(absolutizeMarkdownUrls(markdown, base)).toBe(markdown);
  });

  it("does not rewrite fenced code blocks or inline code", () => {
    const markdown = [
      "```md",
      "![Alt](/path/to/img.jpg) and [link](/blog)",
      "```",
      "",
      "~~~",
      '<img src="/inside.webp" />',
      "~~~",
      "",
      "    [indented](/blog)",
      "",
      "Use `![Alt](/path/to/img.jpg)` and [real](/about).",
      "Use ``[double](/blog) ` inside`` and [real](/about).",
      "A multi-line `code span with [link](/blog)",
      "inside` keeps its text, then [real](/about).",
    ].join("\n");

    expect(absolutizeMarkdownUrls(markdown, base)).toBe(
      [
        "```md",
        "![Alt](/path/to/img.jpg) and [link](/blog)",
        "```",
        "",
        "~~~",
        '<img src="/inside.webp" />',
        "~~~",
        "",
        "    [indented](/blog)",
        "",
        "Use `![Alt](/path/to/img.jpg)` and [real](https://example.com/about).",
        "Use ``[double](/blog) ` inside`` and [real](https://example.com/about).",
        "A multi-line `code span with [link](/blog)",
        "inside` keeps its text, then [real](https://example.com/about).",
      ].join("\n")
    );
  });

  it("keeps angle-bracket destinations with spaces intact", () => {
    expect(absolutizeMarkdownUrls("[x](</a b.png>)", base)).toBe(
      "[x](<https://example.com/a%20b.png>)"
    );
  });

  it("decodes Markdown escapes before resolving destinations", () => {
    const markdown = "[x](/a\\*b) [ref]\n\n[ref]: /a\\*b";

    expect(absolutizeMarkdownUrls(markdown, base)).toBe(
      "[x](https://example.com/a*b) [ref]\n\n[ref]: https://example.com/a*b"
    );
  });

  it("resolves reference definitions inside blockquotes", () => {
    const markdown = "> [ref]: /guide\n>\n> [x][ref]";

    expect(absolutizeMarkdownUrls(markdown, base)).toBe(
      "> [ref]: https://example.com/guide\n>\n> [x][ref]"
    );
  });
});
