import { describe, expect, it } from "vite-plus/test";

import { formatDeviceSpecs, parseDeviceSpecs } from "./device-specs.ts";

describe(parseDeviceSpecs, () => {
  it("reads one pair per line and trims both sides", () => {
    expect(parseDeviceSpecs(" CPU : M4 Pro \n内存: 36 GB ")).toStrictEqual({
      CPU: "M4 Pro",
      内存: "36 GB",
    });
  });

  it("returns null for an empty box", () => {
    expect(parseDeviceSpecs("  \n ")).toBeNull();
  });

  it("keeps a freeform box as the raw spec", () => {
    expect(parseDeviceSpecs("一台安静的小机器\n放在书桌上")).toStrictEqual({
      raw: "一台安静的小机器\n放在书桌上",
    });
  });

  it("lets a later duplicate key win", () => {
    expect(parseDeviceSpecs("内存: 16 GB\n内存: 36 GB")).toStrictEqual({
      内存: "36 GB",
    });
  });
});

describe(formatDeviceSpecs, () => {
  it("round-trips structured specs", () => {
    const text = "CPU: M4 Pro\n内存: 36 GB";

    expect(formatDeviceSpecs(parseDeviceSpecs(text))).toBe(text);
  });

  it("prints the raw spec as the textarea wrote it", () => {
    expect(formatDeviceSpecs({ raw: "一台安静的小机器" })).toBe(
      "一台安静的小机器"
    );
  });

  it("prints nothing for no specs", () => {
    expect(formatDeviceSpecs(null)).toBe("");
  });
});
