import { describe, expect, it } from "vite-plus/test";

import { fitDisclosurePanel } from "./disclosure-position.ts";

describe(fitDisclosurePanel, () => {
  it("keeps a panel below when that side has usable room", () => {
    expect(fitDisclosurePanel(64, 100, 844)).toStrictEqual({
      maxHeight: 728,
      side: "below",
    });
  });

  it("flips above when the trigger is near the bottom of the viewport", () => {
    expect(fitDisclosurePanel(700, 740, 768)).toStrictEqual({
      maxHeight: 684,
      side: "above",
    });
  });

  it("uses the larger side when neither has a comfortable minimum", () => {
    expect(fitDisclosurePanel(60, 100, 220)).toStrictEqual({
      maxHeight: 104,
      side: "below",
    });
  });
});
