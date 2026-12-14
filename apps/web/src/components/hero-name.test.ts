import { describe, expect, it } from "vite-plus/test";

import { headingContainsName } from "./hero-name.ts";

describe("the hero heading", () => {
  it("matches a standalone name", () => {
    expect(headingContainsName("夜行栈 NightStack", "NightStack")).toBeTruthy();
    expect(headingContainsName("夜行栈NightStack", "NightStack")).toBeTruthy();
    expect(headingContainsName("ナイトNightStack", "NightStack")).toBeTruthy();
    expect(headingContainsName("한글NightStack", "NightStack")).toBeTruthy();
    expect(headingContainsName("NightStack", "NightStack")).toBeTruthy();
  });

  it("does not match a name inside another word", () => {
    expect(headingContainsName("NightStacking", "NightStack")).toBeFalsy();
    expect(headingContainsName("NightStack2", "NightStack")).toBeFalsy();
    expect(
      headingContainsName("NightStack\u0338ing", "NightStack")
    ).toBeFalsy();
    expect(headingContainsName("𝐍NightStack", "NightStack")).toBeFalsy();
    expect(headingContainsName("NightStack𝐍", "NightStack")).toBeFalsy();
  });

  it("compares canonically equivalent spellings", () => {
    expect(headingContainsName("Cafe\u0301 Notes", "Caf\u00E9")).toBeTruthy();
  });

  it("treats an empty name as absent", () => {
    expect(headingContainsName("夜行栈", "")).toBeFalsy();
    expect(headingContainsName("夜行栈", "   ")).toBeFalsy();
  });
});
