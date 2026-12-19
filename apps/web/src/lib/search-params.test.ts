import { describe, expect, it } from "vite-plus/test";

import {
  firstValue,
  readFilter,
  readPage,
  readQuery,
} from "./search-params.ts";

describe(firstValue, () => {
  it("takes the first value when a key repeats", () => {
    expect(firstValue(["first", "second"])).toBe("first");
    expect(firstValue("only")).toBe("only");
    expect(firstValue()).toBeUndefined();
    expect(firstValue([])).toBeUndefined();
  });
});

describe(readPage, () => {
  it("reads a positive integer and falls back to 1 otherwise", () => {
    expect(readPage("3")).toBe(3);
    expect(readPage("0")).toBe(1);
    expect(readPage("abc")).toBe(1);
    expect(readPage("9007199254740992")).toBe(1);
    expect(readPage("1e21")).toBe(1);
  });

  it("reads the first page from a repeated key", () => {
    expect(readPage(["2", "5"])).toBe(2);
  });
});

describe(readFilter, () => {
  it("returns undefined for absent or empty values", () => {
    expect(readFilter()).toBeUndefined();
    expect(readFilter("")).toBeUndefined();
    expect(readFilter(["git", "react"])).toBe("git");
  });
});

describe(readQuery, () => {
  it("trims the first repeated value and treats blank as no query", () => {
    expect(readQuery("  agent  ")).toBe("agent");
    expect(readQuery("   ")).toBe("");
    expect(readQuery(["a", "b"])).toBe("a");
  });
});
