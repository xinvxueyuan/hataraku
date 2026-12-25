import { describe, expect, it } from "vite-plus/test";

import { projectIconKey } from "./project-icons.ts";

describe(projectIconKey, () => {
  it("selects the curated icon for each current project", () => {
    expect(projectIconKey("xinvstar")).toBe("xinvstar");
    expect(projectIconKey("Lingchu-Bot")).toBe("lingchu-bot");
  });

  it("falls back to the generic project mark for unknown slugs", () => {
    expect(projectIconKey("some-new-project")).toBe("blocks");
    expect(projectIconKey("  ")).toBe("blocks");
  });
});
