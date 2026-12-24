export interface SettingsOverviewCounts {
  albums: number;
  changelog: number;
  devices: number;
  diary: number;
  drafts: number;
  friends: number;
  micro: number;
  posts: number;
  projects: number;
  skills: number;
  timeline: number;
  tools: number;
}

interface SettingsOverviewMeta {
  readonly count: (counts: SettingsOverviewCounts) => string | null;
  readonly description: string;
  readonly order: number;
}

interface SettingsSectionDefinition {
  readonly group: string;
  readonly href: string;
  readonly label: string;
  readonly overview: SettingsOverviewMeta | null;
  readonly title: string;
}

const overviewOf = (
  description: string,
  order: number,
  count: (counts: SettingsOverviewCounts) => string | null = () => null
): SettingsOverviewMeta => ({ count, description, order });

/**
 * The settings sections, in sidebar order and grouped by the order they first appear.
 *
 * Overview cards are a flat, deliberately different order from the grouped sidebar, so each card
 * carries an explicit position instead of inheriting navigation order.
 */
export const SETTINGS_SECTIONS = [
  {
    group: "内容",
    href: "/settings/admin",
    label: "总览",
    overview: null,
    title: "写作后台",
  },
  {
    group: "内容",
    href: "/settings/admin/posts",
    label: "文章",
    overview: overviewOf(
      "长文，正文是 MDX；保存、发布与分类标签都在这里。",
      0,
      (counts) => `${counts.posts} 篇 · 草稿 ${counts.drafts}`
    ),
    title: "文章",
  },
  {
    group: "内容",
    href: "/settings/admin/micro",
    label: "微言",
    overview: overviewOf(
      "短句与碎片，纯文本，读者在「微言」里看到。",
      1,
      (counts) => `${counts.micro} 条`
    ),
    title: "微言",
  },
  {
    group: "内容",
    href: "/settings/admin/diary",
    label: "日记",
    overview: overviewOf(
      "按日期记录的生活片段，含心情、天气、地点与图片。",
      2,
      (counts) => `${counts.diary} 条`
    ),
    title: "日记",
  },
  {
    group: "内容",
    href: "/settings/admin/projects",
    label: "项目",
    overview: overviewOf(
      "项目与实验，含状态、排序和封面。",
      3,
      (counts) => `${counts.projects} 个`
    ),
    title: "项目",
  },
  {
    group: "内容",
    href: "/settings/admin/albums",
    label: "相册",
    overview: overviewOf(
      "影像集与照片，含封面、拍摄日期和画廊顺序。",
      5,
      (counts) => `${counts.albums} 本`
    ),
    title: "相册",
  },
  {
    group: "内容",
    href: "/settings/admin/changelog",
    label: "更新日志",
    overview: overviewOf(
      "版本记录，发版时记一条。",
      4,
      (counts) => `${counts.changelog} 条`
    ),
    title: "更新日志",
  },
  {
    group: "内容",
    href: "/settings/admin/timeline",
    label: "时间线",
    overview: overviewOf(
      "关于页的时间线，记录里程碑、生活与项目节点。",
      6,
      (counts) => `${counts.timeline} 条`
    ),
    title: "时间线",
  },
  {
    group: "内容",
    href: "/settings/admin/taxonomy",
    label: "分类与标签",
    overview: overviewOf("管理写作分类和标签。", 17),
    title: "分类与标签",
  },
  {
    group: "工具箱",
    href: "/settings/admin/tools",
    label: "工具",
    overview: overviewOf(
      "日常在用的软件、终端与编辑器。",
      7,
      (counts) => `${counts.tools} 个`
    ),
    title: "工具",
  },
  {
    group: "工具箱",
    href: "/settings/admin/devices",
    label: "设备",
    overview: overviewOf(
      "手边的机器，连同照片、规格与状态。",
      8,
      (counts) => `${counts.devices} 台`
    ),
    title: "设备",
  },
  {
    group: "工具箱",
    href: "/settings/admin/skills",
    label: "技能",
    overview: overviewOf(
      "按分类整理的技术栈与熟练度。",
      9,
      (counts) => `${counts.skills} 项`
    ),
    title: "技能",
  },
  {
    group: "工具箱",
    href: "/settings/admin/friends",
    label: "友链",
    overview: overviewOf(
      "常读的站点与写字的人，含头像和标签。",
      10,
      (counts) => `${counts.friends} 位`
    ),
    title: "友链",
  },
  {
    group: "账号",
    href: "/settings/admin/authors",
    label: "作者与邀请",
    overview: overviewOf("管理作者、邀请与角色。", 16),
    title: "作者与邀请",
  },
  {
    group: "账号",
    href: "/settings/admin/profile",
    label: "站点",
    overview: overviewOf("站点名称、简介与作者信息，影响页脚和元数据。", 11),
    title: "站点资料",
  },
  {
    group: "账号",
    href: "/settings/security",
    label: "安全",
    overview: overviewOf("登录会话与两步验证状态。", 12),
    title: "安全",
  },
  {
    group: "账号",
    href: "/settings/two-factor",
    label: "两步验证",
    overview: overviewOf("两步验证的设置与恢复码。", 14),
    title: "两步验证",
  },
  {
    group: "账号",
    href: "/settings/password",
    label: "密码",
    overview: overviewOf("修改登录密码。", 13),
    title: "修改密码",
  },
  {
    group: "集成",
    href: "/settings/api",
    label: "API 令牌",
    overview: overviewOf("选择一枚令牌查看详情，或创建一枚新的写入令牌。", 15),
    title: "API 令牌",
  },
] as const satisfies readonly SettingsSectionDefinition[];

type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export type SettingsPath = SettingsSection["href"];

type SettingsGroupLabel = SettingsSection["group"];

export const SETTINGS_NAV_GROUPS: readonly {
  readonly items: readonly SettingsSection[];
  readonly label: SettingsGroupLabel;
}[] = [
  ...new Set<SettingsGroupLabel>(
    SETTINGS_SECTIONS.map((section) => section.group)
  ),
].map((label) => ({
  items: SETTINGS_SECTIONS.filter((section) => section.group === label),
  label,
}));

type SettingsOverviewSection = SettingsSection & {
  readonly overview: SettingsOverviewMeta;
};

const hasOverview = (
  section: SettingsSection
): section is SettingsOverviewSection => section.overview !== null;

export const SETTINGS_OVERVIEW = SETTINGS_SECTIONS.filter(hasOverview).toSorted(
  (left, right) => left.overview.order - right.overview.order
);

const SECTIONS_BY_SPECIFICITY = [...SETTINGS_SECTIONS].toSorted(
  (left, right) => right.href.length - left.href.length
);

export const settingsSectionForPath = (
  pathname: string
): SettingsSection | undefined =>
  SECTIONS_BY_SPECIFICITY.find(
    ({ href }) => pathname === href || pathname.startsWith(`${href}/`)
  );

export const settingsPathFor = (pathname: string): SettingsPath =>
  settingsSectionForPath(pathname)?.href ?? "/settings/admin";
