/** The short title for a settings route, used as the browser tab's default. */
const SECTION_LABELS = new Map<string, string>([
  ["admin", "写作后台"],
  ["albums", "相册"],
  ["api", "API 令牌"],
  ["changelog", "更新日志"],
  ["devices", "设备"],
  ["diary", "日记"],
  ["friends", "友链"],
  ["micro", "微言"],
  ["password", "修改密码"],
  ["posts", "文章"],
  ["profile", "站点资料"],
  ["projects", "项目"],
  ["security", "安全"],
  ["skills", "技能"],
  ["timeline", "时间线"],
  ["tools", "工具"],
  ["two-factor", "两步验证"],
]);

const label = (segment: string | undefined, fallback: string): string =>
  segment === undefined ? fallback : (SECTION_LABELS.get(segment) ?? fallback);

/**
 * `/settings`, `/settings/admin` and the sections under both.
 *
 * The settings layout has no page of its own, so the pathname is the only source for a tab title:
 * a list page and an editor page under `/settings/admin/posts` both read "文章", and the admin
 * root reads "写作后台".
 */
export const settingsTitleFor = (pathname: string): string => {
  const [root, section, detail] = pathname
    .split("/")
    .filter((part) => part !== "");

  if (root !== "settings" || section === undefined) {
    return "设置";
  }

  if (section !== "admin") {
    return label(section, "设置");
  }

  return label(detail, "写作后台");
};
