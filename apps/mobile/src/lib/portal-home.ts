export type PortalDate = Date | string | null | undefined;

export interface PortalPost {
  date: string | null;
  href: string;
  id: number;
  readingMinutes: number | null;
  title: string;
}

export interface PortalModule {
  description: string;
  href: string;
  key: string;
  label: string;
  meta: string | null;
}

export interface PortalDocument {
  date: string | null;
  href: string;
  label: string;
  title: string;
}

export interface PortalHome {
  brand: {
    name: string;
    nameEn: string | null;
    title: string;
  };
  footer: {
    description: string | null;
    title: string;
  };
  hero: {
    badge: string | null;
    cta: string | null;
    ctaHref: string | null;
    description: string | null;
    heading: string;
    meta: string | null;
    tagline: string | null;
  };
  modules: PortalModule[];
  recentDoc: PortalDocument | null;
  writing: {
    posts: PortalPost[];
    total: number;
  };
}

interface PortalProfileSource {
  description?: string | null;
  hero?: {
    badge?: string | null;
    cta?: string | null;
    ctaHref?: string | null;
    description?: string | null;
    meta?: string | null;
    title?: string | null;
  } | null;
  name?: string | null;
  nameEn?: string | null;
  tagline?: string | null;
}

interface PortalPostSource {
  id: number;
  publishedAt?: PortalDate;
  readingMinutes?: number | null;
  slug?: string | null;
  title: string;
  updatedAt?: PortalDate;
}

interface PortalPaged<T> {
  items: readonly T[];
  total: number;
}

export interface PortalHomeSource {
  albums?: PortalPaged<{
    id: number;
    publishedAt?: PortalDate;
    slug?: string | null;
    title: string;
  }> | null;
  devices?: { total: number } | null;
  friends?: readonly unknown[] | null;
  profile?: PortalProfileSource | null;
  projects?: PortalPaged<{
    slug: string;
    title: string;
  }> | null;
  skills?: readonly unknown[] | null;
  tools?: PortalPaged<{
    name: string;
  }> | null;
  writing?: PortalPaged<PortalPostSource> | null;
}

interface PortalDocEntry {
  slug: string;
  title: string;
  updatedAt: string;
}

/**
 * The web docs are compiled from versioned Markdown at build time. Mobile only needs the public
 * index until the docs collection has a shared runtime source.
 */
const MOBILE_DOCS: readonly PortalDocEntry[] = [
  {
    slug: "getting-started",
    title: "上手",
    updatedAt: "2026-12-15",
  },
  {
    slug: "content-model",
    title: "内容模型",
    updatedAt: "2026-12-15",
  },
  {
    slug: "media",
    title: "相册与照片",
    updatedAt: "2026-12-15",
  },
  {
    slug: "api",
    title: "API 使用指南",
    updatedAt: "2026-12-14",
  },
  {
    slug: "deploying",
    title: "发布与部署",
    updatedAt: "2026-12-16",
  },
  {
    slug: "authoring",
    title: "写作与排版",
    updatedAt: "2026-10-21",
  },
  {
    slug: "embedded-sheet",
    title: "在正文里写表格",
    updatedAt: "2026-10-22",
  },
];

export const PORTAL_NAV_LINKS = [
  { href: "/", label: "首页" },
  { href: "/blog", label: "写作" },
  { href: "/docs", label: "文档" },
  { href: "/projects", label: "项目" },
  { href: "/diary", label: "日记" },
  { href: "/about", label: "关于" },
  { href: "/search", label: "搜索" },
] as const;

export const PORTAL_FEED_LINKS = [
  { href: "/rss.xml", label: "文章 RSS" },
  { href: "/notes/feed.xml", label: "微言 RSS" },
  { href: "/diary/feed.xml", label: "日记 RSS" },
  { href: "/atom.xml", label: "Atom" },
  { href: "/feed.json", label: "JSON Feed" },
  { href: "/sitemap.xml", label: "Sitemap" },
  { href: "/llms.txt", label: "llms.txt" },
  { href: "/llms-full.txt", label: "llms-full.txt" },
] as const;

export const PORTAL_BROWSE_LINKS = [
  { href: "/notes", label: "微言" },
  { href: "/changelog", label: "更新日志" },
  { href: "/albums", label: "相册" },
  { href: "/toolbox", label: "工具箱" },
  { href: "/blog/archive", label: "归档" },
  { href: "/blog/taxonomy", label: "分类" },
] as const;

const DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  day: "numeric",
  month: "long",
  timeZone: "Asia/Shanghai",
  year: "numeric",
});

export const formatPortalDate = (value: PortalDate): string | null => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : DATE_FORMATTER.format(date);
};

const FALLBACK_POSTS: PortalPost[] = [
  {
    date: formatPortalDate("2026-10-23"),
    href: "/blog/40",
    id: 40,
    readingMinutes: 9,
    title: "Windows 上纯 Agent Vibe Coding：先把 Git 的 autocrlf 设为 input",
  },
  {
    date: formatPortalDate("2026-10-17"),
    href: "/blog/39",
    id: 39,
    readingMinutes: 12,
    title: "一步步用 Google AI Studio 做出并部署自己的 Android 应用",
  },
  {
    date: formatPortalDate("2026-07-07"),
    href: "/blog/38",
    id: 38,
    readingMinutes: 7,
    title: "2026年开源安全威胁态势全景报告",
  },
];

export const FALLBACK_PORTAL_HOME: PortalHome = {
  brand: {
    name: "夜行栈",
    nameEn: "NightStack",
    title: "夜行栈 NightStack",
  },
  footer: {
    description: "把代码、学习与生活编排成一片可阅读的个人星图",
    title: "夜行栈 NightStack",
  },
  hero: {
    badge: "全栈工程 · 系统设计",
    cta: "阅读最新文章",
    ctaHref: "/blog",
    description: "这里集中展示我公开维护的项目、使用的技术与持续发布的文章。",
    heading: "夜行栈 NightStack",
    meta: "已更新 34 篇 · 每周二推送",
    tagline: "昼 · 清醒记录构建 / 夜 · 沉浸漫游沉思",
  },
  modules: [
    {
      description: FALLBACK_POSTS[0]?.title ?? "浏览全部写作",
      href: "/blog",
      key: "writing",
      label: "写作",
      meta: "34 篇",
    },
    {
      description: "发布与部署",
      href: "/docs",
      key: "docs",
      label: "文档",
      meta: "7 篇",
    },
    {
      description: "xinvStar",
      href: "/projects",
      key: "projects",
      label: "项目",
      meta: "2 个",
    },
    {
      description: "一些可爱的图片",
      href: "/albums",
      key: "albums",
      label: "相册",
      meta: "1 本",
    },
    {
      description: "浏览全部工具箱",
      href: "/toolbox",
      key: "toolbox",
      label: "工具箱",
      meta: "7 项",
    },
    {
      description: "按月份翻文章",
      href: "/blog/archive",
      key: "archive",
      label: "归档",
      meta: null,
    },
    {
      description: "按主题找文章",
      href: "/blog/taxonomy",
      key: "taxonomy",
      label: "分类",
      meta: null,
    },
  ],
  recentDoc: {
    date: formatPortalDate("2026-12-16"),
    href: "/docs/deploying",
    label: "最近文档",
    title: "发布与部署",
  },
  writing: {
    posts: FALLBACK_POSTS,
    total: 34,
  },
};

export const portalUrl = (origin: string, path: string): string =>
  new URL(path, origin).toString();

export const searchPortalUrl = (origin: string, query: string): string => {
  const url = new URL("/search", origin);
  const trimmed = query.trim();

  if (trimmed !== "") {
    url.searchParams.set("q", trimmed);
  }

  return url.toString();
};

const nonEmpty = (value: string | null | undefined): string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();

  return trimmed === "" ? null : trimmed;
};

const contentSegment = (item: { id: number; slug?: string | null }): string =>
  nonEmpty(item.slug) ?? String(item.id);

const latestDocument = (): PortalDocEntry | null => {
  let latest: PortalDocEntry | null = null;

  for (const doc of MOBILE_DOCS) {
    if (latest === null || doc.updatedAt > latest.updatedAt) {
      latest = doc;
    }
  }

  return latest;
};

const heroMeta = (
  template: string | null,
  postCount: number
): string | null => {
  if (template === null) {
    return null;
  }

  return template.replaceAll("{posts}", String(postCount));
};

const mapPost = (post: PortalPostSource): PortalPost => ({
  date: formatPortalDate(post.publishedAt ?? post.updatedAt),
  href: `/blog/${contentSegment(post)}`,
  id: post.id,
  readingMinutes: post.readingMinutes ?? null,
  title: post.title,
});

const mapDocument = (doc: PortalDocEntry | null): PortalDocument | null =>
  doc === null
    ? null
    : {
        date: formatPortalDate(doc.updatedAt),
        href: `/docs/${doc.slug}`,
        label: "最近文档",
        title: doc.title,
      };

const toolboxCount = (source: PortalHomeSource): number => {
  const { devices, friends, skills, tools } = source;

  if (
    tools === null ||
    tools === undefined ||
    devices === null ||
    devices === undefined ||
    skills === null ||
    skills === undefined ||
    friends === null ||
    friends === undefined
  ) {
    return 7;
  }

  return tools.total + devices.total + skills.length + friends.length;
};

const writingModule = (
  postTotal: number,
  posts: readonly PortalPost[]
): PortalModule | null =>
  postTotal <= 0
    ? null
    : {
        description: posts[0]?.title ?? "浏览全部写作",
        href: "/blog",
        key: "writing",
        label: "写作",
        meta: `${String(postTotal)} 篇`,
      };

const docsModule = (): PortalModule => ({
  description: latestDocument()?.title ?? "浏览全部文档",
  href: "/docs",
  key: "docs",
  label: "文档",
  meta: `${String(MOBILE_DOCS.length)} 篇`,
});

const projectsModule = (
  projects: PortalHomeSource["projects"]
): PortalModule | null => {
  const total = projects?.total ?? 2;

  if (total <= 0) {
    return null;
  }

  return {
    description: projects?.items[0]?.title ?? "xinvStar",
    href: "/projects",
    key: "projects",
    label: "项目",
    meta: `${String(total)} 个`,
  };
};

const albumsModule = (
  albums: PortalHomeSource["albums"]
): PortalModule | null => {
  const total = albums?.total ?? 1;

  if (total <= 0) {
    return null;
  }

  const latestAlbum = albums?.items[0];

  return {
    description: latestAlbum?.title ?? "一些可爱的图片",
    href:
      latestAlbum === undefined
        ? "/albums"
        : `/albums/${contentSegment(latestAlbum)}`,
    key: "albums",
    label: "相册",
    meta: `${String(total)} 本`,
  };
};

const toolboxModule = (source: PortalHomeSource): PortalModule | null => {
  const total = toolboxCount(source);

  if (total <= 0) {
    return null;
  }

  return {
    description: source.tools?.items[0]?.name ?? "浏览全部工具箱",
    href: "/toolbox",
    key: "toolbox",
    label: "工具箱",
    meta: `${String(total)} 项`,
  };
};

const FIXED_MODULES: readonly PortalModule[] = [
  {
    description: "按月份翻文章",
    href: "/blog/archive",
    key: "archive",
    label: "归档",
    meta: null,
  },
  {
    description: "按主题找文章",
    href: "/blog/taxonomy",
    key: "taxonomy",
    label: "分类",
    meta: null,
  },
];

const moduleList = (
  source: PortalHomeSource,
  postTotal: number,
  posts: readonly PortalPost[]
): PortalModule[] => {
  const candidates: (PortalModule | null)[] = [
    writingModule(postTotal, posts),
    docsModule(),
    projectsModule(source.projects),
    albumsModule(source.albums),
    toolboxModule(source),
    ...FIXED_MODULES,
  ];

  return candidates.filter((module): module is PortalModule => module !== null);
};

const resolveBrand = (
  profile: PortalProfileSource | null
): PortalHome["brand"] => {
  if (profile === null) {
    return FALLBACK_PORTAL_HOME.brand;
  }

  const name = nonEmpty(profile.name) ?? FALLBACK_PORTAL_HOME.brand.name;
  const nameEn = nonEmpty(profile.nameEn);

  const title = [name, nameEn]
    .filter((part): part is string => part !== null)
    .join(" ");

  return { name, nameEn, title: title === "" ? name : title };
};

const resolveHero = ({
  brandTitle,
  hero,
  postCount,
  profile,
}: {
  brandTitle: string;
  hero: NonNullable<PortalProfileSource["hero"]> | null;
  postCount: number;
  profile: PortalProfileSource;
}): PortalHome["hero"] => {
  const meta = heroMeta(nonEmpty(hero?.meta), postCount);
  const cta = nonEmpty(hero?.cta);
  const ctaHref = nonEmpty(hero?.ctaHref);

  return {
    badge: nonEmpty(hero?.badge),
    cta: cta !== null && ctaHref !== null ? cta : null,
    ctaHref,
    description: nonEmpty(hero?.description) ?? nonEmpty(profile.description),
    heading: nonEmpty(hero?.title) ?? brandTitle,
    meta,
    tagline: nonEmpty(profile.tagline) ?? FALLBACK_PORTAL_HOME.hero.tagline,
  };
};

const resolveWriting = (source: PortalHomeSource): PortalHome["writing"] => {
  if (source.writing === null || source.writing === undefined) {
    return FALLBACK_PORTAL_HOME.writing;
  }

  return {
    posts: source.writing.items.map(mapPost),
    total: source.writing.total,
  };
};

const resolveFooter = (
  brandTitle: string,
  profile: PortalProfileSource | null
): PortalHome["footer"] =>
  profile === null
    ? FALLBACK_PORTAL_HOME.footer
    : {
        description: nonEmpty(profile.description),
        title: brandTitle,
      };

/**
 * Builds the mobile portal from whatever public data has resolved so far. The reference snapshot
 * keeps the first frame complete while the network is quiet or offline; a successful response
 * replaces only the slice it owns.
 */
export const buildPortalHome = (source: PortalHomeSource): PortalHome => {
  const profile = source.profile ?? null;
  const writing = resolveWriting(source);
  const brand = resolveBrand(profile);

  const hero =
    profile === null
      ? FALLBACK_PORTAL_HOME.hero
      : resolveHero({
          brandTitle: brand.title,
          hero: profile.hero ?? null,
          postCount: writing.total,
          profile,
        });

  const latestDoc = latestDocument();

  return {
    brand,
    footer: resolveFooter(brand.title, profile),
    hero,
    modules: moduleList(source, writing.total, writing.posts),
    recentDoc: latestDoc === null ? null : mapDocument(latestDoc),
    writing,
  };
};
