import { describe, expect, it } from "vite-plus/test";

import { cn } from "./utils.ts";

describe(cn, () => {
  it("keeps a text colour beside the custom control font size", () => {
    const merged = cn("text-primary-foreground", "text-control");

    expect(merged).toContain("text-primary-foreground");
    expect(merged).toContain("text-control");
  });

  it("still treats two font sizes as one property", () => {
    expect(cn("text-xs", "text-control")).toBe("text-control");
  });
});
