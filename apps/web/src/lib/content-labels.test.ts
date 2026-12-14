import { describe, expect, it } from "vite-plus/test";

import {
  deviceCategoryLabel,
  deviceStatusLabel,
  microTypeLabel,
  skillCategoryLabel,
  timelineCategoryLabel,
  toolCategoryLabel,
} from "./content-labels.ts";

describe(microTypeLabel, () => {
  it("translates every editor type and preserves unknown values", () => {
    expect(microTypeLabel("text")).toBe("文本");
    expect(microTypeLabel("link")).toBe("链接");
    expect(microTypeLabel("music")).toBe("音乐");
    expect(microTypeLabel("future-type")).toBe("future-type");
  });
});

describe(timelineCategoryLabel, () => {
  it("translates known categories and preserves unknown values", () => {
    expect(timelineCategoryLabel("milestone")).toBe("里程碑");
    expect(timelineCategoryLabel("life")).toBe("生活");
    expect(timelineCategoryLabel("travel")).toBe("travel");
  });
});

describe(toolCategoryLabel, () => {
  it("translates every shelf category, including writing", () => {
    expect(toolCategoryLabel("devtools")).toBe("开发工具");
    expect(toolCategoryLabel("writing")).toBe("写作");
    expect(toolCategoryLabel("future-tool")).toBe("future-tool");
  });
});

describe(deviceCategoryLabel, () => {
  it("translates the seeded laptop category", () => {
    expect(deviceCategoryLabel("laptop")).toBe("笔记本");
    expect(deviceCategoryLabel("network")).toBe("网络设备");
    expect(deviceCategoryLabel("future-device")).toBe("future-device");
  });
});

describe(deviceStatusLabel, () => {
  it("translates both lifecycle states", () => {
    expect(deviceStatusLabel("active")).toBe("在用");
    expect(deviceStatusLabel("archived")).toBe("退役");
  });
});

describe(skillCategoryLabel, () => {
  it("translates the categories the editor suggests", () => {
    expect(skillCategoryLabel("design")).toBe("设计");
    expect(skillCategoryLabel("general")).toBe("通用");
    expect(skillCategoryLabel("future-skill")).toBe("future-skill");
  });
});
