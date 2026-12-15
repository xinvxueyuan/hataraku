import { describe, expect, it } from "vite-plus/test";

import { estimateReadingMinutes, readingMinutesFor } from "./reading-time.ts";

describe(estimateReadingMinutes, () => {
  it("counts Chinese characters at 400 per minute", () => {
    expect(estimateReadingMinutes("字".repeat(800))).toBe(2);
    expect(estimateReadingMinutes("字".repeat(401))).toBe(2);
  });

  it("counts Latin words at 200 per minute", () => {
    expect(estimateReadingMinutes("word ".repeat(200))).toBe(1);
    expect(estimateReadingMinutes("word ".repeat(201))).toBe(2);
  });

  it("adds both scripts and never returns less than one minute", () => {
    expect(
      estimateReadingMinutes(`${"字".repeat(400)} ${"word ".repeat(200)}`)
    ).toBe(2);
    expect(estimateReadingMinutes("")).toBe(1);
  });
});

describe(readingMinutesFor, () => {
  it("returns null for a missing, blank or structural-only body", () => {
    expect(readingMinutesFor(null)).toBeNull();
    expect(readingMinutesFor("   \n")).toBeNull();
    expect(readingMinutesFor("---\n\n```\n```\n")).toBeNull();
  });

  it("returns the estimate once there is countable content", () => {
    expect(readingMinutesFor("字".repeat(401))).toBe(2);
    expect(readingMinutesFor("word")).toBe(1);
  });
});
