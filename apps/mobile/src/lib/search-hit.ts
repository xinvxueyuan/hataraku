import type { PortalDate } from "#src/lib/portal-home.ts";

export type SearchHitKind =
  | "album"
  | "changelog"
  | "device"
  | "diary"
  | "friend"
  | "note"
  | "post"
  | "project"
  | "skill"
  | "timeline"
  | "tool";

export interface SearchHit {
  albumId: number | null;
  description: string | null;
  id: string;
  kind: SearchHitKind;
  postId: number | null;
  publishedAt?: PortalDate;
  readingMinutes?: number | null;
  slug: string | null;
  snippet?: { text: string } | null;
  title: string;
}

const TOOLBOX_PATHS: Partial<Record<SearchHitKind, string>> = {
  device: "/toolbox/devices",
  friend: "/toolbox/friends",
  skill: "/toolbox/skills",
  tool: "/toolbox/tools",
};

export const SEARCH_KIND_LABELS: Record<SearchHitKind, string> = {
  album: "相册",
  changelog: "更新日志",
  device: "设备",
  diary: "日记",
  friend: "友链",
  note: "微言",
  post: "文章",
  project: "项目",
  skill: "技能",
  timeline: "时间线",
  tool: "工具",
};

const segment = (value: string | null | undefined): string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  const trimmed = value.trim();

  return trimmed === "" ? null : trimmed;
};

const anchored = (path: string, fragment: string | null): string =>
  fragment === null ? path : `${path}#${encodeURIComponent(fragment)}`;

const contentPath = (base: string, id: number | null, slug: string | null) => {
  const cleanSlug = segment(slug);

  if (cleanSlug !== null) {
    return `${base}/${encodeURIComponent(cleanSlug)}`;
  }

  return id === null ? base : `${base}/${String(id)}`;
};

/** Maps a public search hit to the web address that owns its detail page. */
export const searchHitHref = (hit: SearchHit): string => {
  const toolboxPath = TOOLBOX_PATHS[hit.kind];
  const slug = segment(hit.slug);

  if (toolboxPath !== undefined) {
    return toolboxPath;
  }

  if (hit.kind === "album") {
    return contentPath("/albums", hit.albumId, hit.slug);
  }

  if (hit.kind === "changelog") {
    return anchored("/changelog", slug);
  }

  if (hit.kind === "timeline") {
    return anchored("/about", slug === null ? null : `timeline-${slug}`);
  }

  if (hit.kind === "diary") {
    return slug === null ? "/diary" : `/diary/${encodeURIComponent(slug)}`;
  }

  if (hit.kind === "note") {
    return slug === null ? "/notes" : `/notes/${encodeURIComponent(slug)}`;
  }

  if (hit.kind === "project") {
    return slug === null
      ? "/projects"
      : `/projects/${encodeURIComponent(slug)}`;
  }

  return contentPath("/blog", hit.postId, slug);
};
