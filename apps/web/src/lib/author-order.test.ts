import { describe, expect, it } from "vite-plus/test";

import { movePrimaryAuthor } from "./author-order.ts";

describe(movePrimaryAuthor, () => {
  it("keeps the previous primary author as a co-author", () => {
    expect(movePrimaryAuthor(["ada", "grace", "linus"], "grace")).toStrictEqual(
      ["grace", "ada", "linus"]
    );
  });

  it("does not duplicate an author who was already a co-author", () => {
    expect(movePrimaryAuthor(["ada", "grace"], "grace")).toStrictEqual([
      "grace",
      "ada",
    ]);
  });
});
