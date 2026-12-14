import { describe, expect, it } from "vite-plus/test";

import { admonitionsAsBlockquotes, expandAdmonitions } from "./admonitions.ts";

describe(admonitionsAsBlockquotes, () => {
  it("turns a titled note into a blockquote", () => {
    const output = admonitionsAsBlockquotes(
      "前\n\n:::note 读前提示\n正文 **重点**\n:::\n\n后"
    );

    expect(output).toContain("> **说明：读前提示**");
    expect(output).toContain("> 正文 **重点**");
    expect(output).not.toContain(":::note");
  });

  it("keeps a directive inside a fence literal", () => {
    const source = "```markdown\n:::note\n示例\n:::\n```";

    expect(admonitionsAsBlockquotes(source)).toBe(source);
  });

  it("closes an unterminated block at the end of the body", () => {
    expect(admonitionsAsBlockquotes(":::tip\n建议\n")).toContain("> 建议");
  });
});

describe(expandAdmonitions, () => {
  it("keeps the MDX component form used by the renderer", () => {
    expect(expandAdmonitions(":::warning 小心\n正文\n:::")).toContain(
      '<Admonition type="warning" title="小心">'
    );
  });
});
