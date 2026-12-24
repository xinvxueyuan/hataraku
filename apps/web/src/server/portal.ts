import "server-only";
import { contentPath } from "#src/components/content-path.ts";
import type { SitePost, SiteProject } from "#src/components/site-content.ts";
import { microTitle } from "#src/lib/micro-title.ts";
import { docs } from "#src/server/docs.ts";
import type { PortalDate, PortalModule } from "#src/server/portal-modules.ts";
import { buildPortalModules } from "#src/server/portal-modules.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The portal reads one row per module in parallel and reduces them to a stable shape. Pages never
 * call these procedures themselves: the module list is the only place that decides what the home
 * page knows about the site.
 */

export interface PortalContent {
  modules: PortalModule[];
  projects: SiteProject[];
  /** The newest writing, in the same order the blog list shows it. */
  recentWriting: SitePost[];
}

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const dateOf = (value: Date | string | null | undefined): PortalDate => {
  if (value === null || value === undefined || value === "") {
    return { display: null, iso: null };
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime())
    ? { display: null, iso: null }
    : { display: dateFormatter.format(date), iso: date.toISOString() };
};

export const loadPortal = async (): Promise<PortalContent> => {
  const [
    posts,
    projects,
    albums,
    notes,
    diary,
    changelog,
    tools,
    devices,
    skills,
    friends,
  ] = await Promise.all([
    serverCall.posts.list({ page: 1, pageSize: 3 }),
    serverCall.content.projects.list({ page: 1, pageSize: 6 }),
    serverCall.media.albums.list({ page: 1, pageSize: 1 }),
    serverCall.content.micro.list({ page: 1, pageSize: 1 }),
    serverCall.media.diary.list({ page: 1, pageSize: 1 }),
    serverCall.content.changelog.list({ page: 1, pageSize: 1 }),
    serverCall.content.tools.list({ page: 1, pageSize: 1 }),
    serverCall.media.devices.list({ page: 1, pageSize: 1 }),
    serverCall.content.skills.list(),
    serverCall.content.friends.list(),
  ]);

  const [post] = posts.items;
  const [project] = projects.items;
  const [album] = albums.items;
  const [note] = notes.items;
  const [diaryEntry] = diary.items;
  const [release] = changelog.items;
  const [tool] = tools.items;

  const toolboxCount =
    tools.total + devices.total + skills.length + friends.length;

  const latestDoc = docs
    .toSorted((left, right) =>
      (left.updatedAt ?? "").localeCompare(right.updatedAt ?? "")
    )
    .at(-1);

  return {
    modules: buildPortalModules([
      {
        count: posts.total,
        countUnit: "篇",
        href: "/blog",
        key: "writing",
        label: "写作",
        latest:
          post === undefined
            ? null
            : {
                date: dateOf(post.publishedAt ?? post.updatedAt),
                href: contentPath("/blog", post),
                title: post.title,
              },
      },
      {
        count: docs.length,
        countUnit: "篇",
        href: "/docs",
        key: "docs",
        label: "文档",
        latest:
          latestDoc === undefined
            ? null
            : {
                date: dateOf(latestDoc.updatedAt),
                href: `/docs/${latestDoc.slug}`,
                title: latestDoc.title,
              },
      },
      {
        count: projects.total,
        countUnit: "个",
        href: "/projects",
        key: "projects",
        label: "项目",
        latest:
          project === undefined
            ? null
            : {
                date: dateOf(project.publishedAt ?? project.updatedAt),
                href: `/projects/${project.slug}`,
                title: project.title,
              },
      },
      {
        count: albums.total,
        countUnit: "本",
        href: "/albums",
        key: "albums",
        label: "相册",
        latest:
          album === undefined
            ? null
            : {
                date: dateOf(album.date ?? album.publishedAt),
                href: contentPath("/albums", album),
                title: album.title,
              },
      },
      {
        count: notes.total,
        countUnit: "条",
        href: "/notes",
        key: "notes",
        label: "微言",
        latest:
          note === undefined
            ? null
            : {
                date: dateOf(note.publishedAt),
                href: `/notes/${note.slug}`,
                title: microTitle(note.content, 48),
              },
      },
      {
        count: diary.total,
        countUnit: "篇",
        href: "/diary",
        key: "diary",
        label: "日记",
        latest:
          diaryEntry === undefined
            ? null
            : {
                date: dateOf(
                  diaryEntry.date ??
                    diaryEntry.publishedAt ??
                    diaryEntry.createdAt
                ),
                href: `/diary/${diaryEntry.slug}`,
                title: diaryEntry.title ?? microTitle(diaryEntry.content, 48),
              },
      },
      {
        count: changelog.total,
        countUnit: "条",
        href: "/changelog",
        key: "changelog",
        label: "更新日志",
        latest:
          release === undefined
            ? null
            : {
                date: dateOf(release.releasedAt ?? release.createdAt),
                href: "/changelog",
                title: release.title ?? release.version,
              },
      },
      {
        count: toolboxCount,
        countUnit: "项",
        href: "/toolbox",
        key: "toolbox",
        label: "工具箱",
        latest:
          tool === undefined
            ? null
            : {
                date: dateOf(tool.createdAt),
                href: "/toolbox",
                title: tool.name,
              },
      },
    ]),
    projects: projects.items,
    recentWriting: posts.items,
  };
};
