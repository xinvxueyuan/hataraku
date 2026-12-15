import { describe, expect, it } from "vite-plus/test";

import { clamp, graphemeCount, sizeForTitle } from "./og-text.ts";

describe(clamp, () => {
  it("removes control characters and tag delimiters", () => {
    expect(clamp("<b>标题</b>\n第二行", 40)).toBe("b 标题 /b 第二行");
  });

  it("keeps a value at the budget unchanged", () => {
    expect(clamp("字".repeat(84), 84, true)).toBe("字".repeat(84));
  });

  it("replaces the last grapheme with an ellipsis past the budget", () => {
    const result = clamp("字".repeat(85), 84, true);

    expect(result).toBe(`${"字".repeat(83)}…`);
    expect(graphemeCount(result)).toBe(84);
  });

  it("counts a ZWJ emoji as one grapheme", () => {
    expect(graphemeCount("👨‍👩‍👧‍👦")).toBe(1);
    expect(clamp("👨‍👩‍👧‍👦".repeat(84), 84, true)).toBe("👨‍👩‍👧‍👦".repeat(84));
    expect(clamp("👨‍👩‍👧‍👦".repeat(85), 84, true)).toBe(`${"👨‍👩‍👧‍👦".repeat(83)}…`);
  });

  it("does not append an ellipsis when the caller does not ask for one", () => {
    expect(clamp("字".repeat(85), 84)).toBe("字".repeat(84));
  });
});

describe(sizeForTitle, () => {
  it("keeps the largest size up to 26 graphemes", () => {
    expect(sizeForTitle(26)).toBe(70);
    expect(sizeForTitle(27)).toBe(60);
    expect(sizeForTitle(40)).toBe(60);
  });

  it("steps down again past 40 and 64 graphemes", () => {
    expect(sizeForTitle(41)).toBe(52);
    expect(sizeForTitle(64)).toBe(52);
    expect(sizeForTitle(65)).toBe(46);
  });
});
