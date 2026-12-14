import { describe, expect, it } from "vite-plus/test";

import { decodeSegment } from "#src/lib/url-segment.ts";

describe(decodeSegment, () => {
  it("decodes a percent-encoded Chinese tag", () => {
    expect(decodeSegment("%E8%AE%BE%E8%AE%A1")).toBe("设计");
  });

  it("returns the raw value when the escape sequence is malformed", () => {
    expect(decodeSegment("%E0%A4%A")).toBe("%E0%A4%A");
  });
});
