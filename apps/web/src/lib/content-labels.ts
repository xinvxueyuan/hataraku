const MICRO_TYPE_LABELS = new Map([
  ["code", "代码"],
  ["dialogue", "对话"],
  ["image", "图片"],
  ["link", "链接"],
  ["music", "音乐"],
  ["note", "随记"],
  ["text", "文本"],
]);

/** The editor's closed set of note types, with a fallback for rows written before a label landed. */
export const microTypeLabel = (type: string): string =>
  MICRO_TYPE_LABELS.get(type) ?? type;

const TIMELINE_CATEGORY_LABELS = new Map([
  ["life", "生活"],
  ["milestone", "里程碑"],
  ["project", "项目"],
  ["writing", "写作"],
]);

export const timelineCategoryLabel = (category: string): string =>
  TIMELINE_CATEGORY_LABELS.get(category) ?? category;

const TOOL_CATEGORY_LABELS = new Map([
  ["dev", "开发"],
  ["design", "设计"],
  ["devtools", "开发工具"],
  ["editor", "编辑器"],
  ["terminal", "终端"],
  ["writing", "写作"],
]);

export const toolCategoryLabel = (category: string): string =>
  TOOL_CATEGORY_LABELS.get(category) ?? category;

const DEVICE_CATEGORY_LABELS = new Map([
  ["gear", "装备"],
  ["laptop", "笔记本"],
  ["network", "网络设备"],
  ["phone", "手机"],
  ["tablet", "平板"],
  ["watch", "手表"],
]);

export const deviceCategoryLabel = (category: string): string =>
  DEVICE_CATEGORY_LABELS.get(category) ?? category;

const DEVICE_STATUS_LABELS = new Map([
  ["active", "在用"],
  ["archived", "退役"],
]);

export const deviceStatusLabel = (status: string): string =>
  DEVICE_STATUS_LABELS.get(status) ?? status;

const SKILL_CATEGORY_LABELS = new Map([
  ["backend", "后端"],
  ["database", "数据库"],
  ["design", "设计"],
  ["devops", "运维"],
  ["frontend", "前端"],
  ["general", "通用"],
]);

export const skillCategoryLabel = (category: string): string =>
  SKILL_CATEGORY_LABELS.get(category) ?? category;
