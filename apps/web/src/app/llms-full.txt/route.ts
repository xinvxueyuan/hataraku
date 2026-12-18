import { contentPath, contentSegment } from "#src/components/content-path.ts";
import {
  describeSite,
  loadAlbums,
  loadAllPosts,
  loadAllProjects,
  loadPostBody,
  loadSiteProfile,
} from "#src/components/site-content.ts";
import type {
  SiteAlbum,
  SitePost,
  SiteProject,
} from "#src/components/site-content.ts";
import {
  absoluteUrl,
  dateOnly,
  excerptOf,
  loadAllRows,
  SITE_LANGUAGE,
  siteOrigin,
} from "#src/components/site.ts";
import { conditionalTextResponse } from "#src/lib/conditional-text-response.ts";
import { timelineCategoryLabel } from "#src/lib/content-labels.ts";
import { absolutizeMarkdownUrls } from "#src/lib/markdown/absolute-urls.ts";
import { admonitionsAsBlockquotes } from "#src/lib/markdown/admonitions.ts";
import { docs } from "#src/server/docs.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * /llms-full.txt — a full-content snapshot for a single ingest.
 *
 * Article bodies are written out in full, matching the v2 behaviour: an LLM that has to fetch each
 * article separately is not better served by an excerpt. The size is bounded by capping how many
 * rows of each kind are included (v2 capped articles at 50), and the header states the
 * included/available counts so the truncation is visible rather than silent. Relative links and
 * images are resolved against each page URL so the single-file snapshot is self-contained.
 */

export const dynamic = "force-dynamic";

const POST_LIMIT = 50;
const MICRO_LIMIT = 100;
const DIARY_LIMIT = 100;
const TIMELINE_LIMIT = 100;
const CHANGELOG_LIMIT = 100;

type MicroRow = Awaited<
  ReturnType<typeof serverCall.content.micro.list>
>["items"][number];

type DiaryRow = Awaited<
  ReturnType<typeof serverCall.media.diary.list>
>["items"][number];

type TimelineRow = Awaited<
  ReturnType<typeof serverCall.media.timeline.list>
>["items"][number];

type ChangelogRow = Awaited<
  ReturnType<typeof serverCall.content.changelog.list>
>["items"][number];

type ToolRow = Awaited<
  ReturnType<typeof serverCall.content.tools.list>
>["items"][number];

type DeviceRow = Awaited<
  ReturnType<typeof serverCall.media.devices.list>
>["items"][number];

type SkillRow = Awaited<
  ReturnType<typeof serverCall.content.skills.list>
>[number];

type FriendRow = Awaited<
  ReturnType<typeof serverCall.content.friends.list>
>[number];

const postLines = (post: SitePost, body: string, origin: string): string[] => {
  const postUrl = absoluteUrl(origin, contentPath("/blog", post));
  const lines = [`## ${post.title}`, "", `- URL: ${postUrl}`];

  if (post.publishedAt !== null) {
    lines.push(`- 发布时间: ${dateOnly(post.publishedAt)}`);
  }

  if (post.updatedAt !== null) {
    lines.push(`- 更新时间: ${dateOnly(post.updatedAt)}`);
  }

  if (post.categorySlug !== null) {
    lines.push(`- 分类: ${post.categorySlug}`);
  }

  if (post.tags.length > 0) {
    lines.push(`- 标签: ${post.tags.join(", ")}`);
  }

  if (post.readingMinutes !== null) {
    lines.push(`- 阅读时长: ${post.readingMinutes} 分钟`);
  }

  lines.push("");

  if (post.description !== null) {
    lines.push(`> ${post.description.replaceAll(/\s+/gu, " ").trim()}`, "");
  }

  lines.push(
    body === ""
      ? "（正文暂不可用）"
      : absolutizeMarkdownUrls(admonitionsAsBlockquotes(body), postUrl),
    "",
    "---",
    ""
  );

  return lines;
};

const microLines = (entry: MicroRow): string[] => {
  const meta = [
    entry.publishedAt === null ? "未标注" : dateOnly(entry.publishedAt),
    entry.type,
    entry.tags.length === 0 ? null : `标签: ${entry.tags.join(", ")}`,
  ].filter((part) => part !== null);

  return [
    `## 微言：${entry.slug}`,
    "",
    ...meta.map((part) => `- ${part}`),
    "",
    entry.content.trim(),
    "",
    "---",
    "",
  ];
};

const diaryLines = (entry: DiaryRow, origin: string): string[] => {
  const diaryUrl = absoluteUrl(origin, `/diary/${entry.slug}`);

  const meta = [
    entry.date ?? dateOnly(entry.createdAt),
    entry.mood,
    entry.weather,
    entry.location,
    entry.tags.length === 0 ? null : `标签: ${entry.tags.join(", ")}`,
  ].filter((part) => part !== null);

  return [
    `## 日记：${entry.title ?? dateOnly(entry.createdAt)}`,
    "",
    `- URL: ${diaryUrl}`,
    ...meta.map((part) => `- ${part}`),
    "",
    absolutizeMarkdownUrls(entry.content.trim(), diaryUrl),
    "",
    "---",
    "",
  ];
};

const timelineLines = (entry: TimelineRow, origin: string): string[] => {
  const meta = [
    entry.date ?? dateOnly(entry.createdAt),
    timelineCategoryLabel(entry.category),
    entry.link,
    entry.highlight ? "重点节点" : null,
  ].filter((part) => part !== null);

  return [
    `## 时间线：${entry.title}`,
    "",
    `- URL: ${absoluteUrl(origin, `/about#timeline-${entry.slug}`)}`,
    ...meta.map((part) => `- ${part}`),
    "",
    entry.description === null ? "（暂无说明）" : entry.description.trim(),
    "",
    "---",
    "",
  ];
};

const changelogLines = (entry: ChangelogRow, origin: string): string[] => {
  const changelogUrl = absoluteUrl(origin, "/changelog");
  const lines = [`## 更新日志：${entry.version}`, ""];

  lines.push(`- 日期: ${entry.releasedAt ?? dateOnly(entry.createdAt)}`);

  if (entry.title !== null) {
    lines.push(`- 标题: ${entry.title}`);
  }

  if (entry.highlight) {
    lines.push("- 重点版本");
  }

  lines.push("");

  for (const change of entry.changes) {
    lines.push(`- ${change}`);
  }

  if (entry.changes.length > 0) {
    lines.push("");
  }

  if (entry.bodyMd !== null && entry.bodyMd.trim() !== "") {
    lines.push(
      absolutizeMarkdownUrls(
        admonitionsAsBlockquotes(entry.bodyMd.trim()),
        changelogUrl
      ),
      ""
    );
  }

  lines.push("---", "");

  return lines;
};

const docLines = (doc: (typeof docs)[number], origin: string): string[] => {
  const docUrl = absoluteUrl(origin, `/docs/${doc.slug}`);
  const lines = [`## 文档：${doc.title}`, "", `- URL: ${docUrl}`];

  if (doc.section !== undefined) {
    lines.push(`- 分区: ${doc.section}`);
  }

  if (doc.updatedAt !== undefined) {
    lines.push(`- 更新时间: ${dateOnly(new Date(doc.updatedAt))}`);
  }

  lines.push("");

  if (doc.description !== undefined) {
    lines.push(`> ${doc.description.replaceAll(/\s+/gu, " ").trim()}`, "");
  }

  lines.push(
    absolutizeMarkdownUrls(admonitionsAsBlockquotes(doc.body.trim()), docUrl),
    "",
    "---",
    ""
  );

  return lines;
};

const projectLines = (project: SiteProject, origin: string): string[] => {
  const projectUrl = absoluteUrl(origin, `/projects/${project.slug}`);

  const lines = [
    `## 项目：${project.title}`,
    "",
    `- URL: ${projectUrl}`,
    `- 状态: ${project.status}`,
  ];

  if (project.link !== null) {
    lines.push(`- 访问: ${project.link}`);
  }

  if (project.repo !== null) {
    lines.push(`- 源码: ${project.repo}`);
  }

  if (project.tags.length > 0) {
    lines.push(`- 标签: ${project.tags.join(", ")}`);
  }

  lines.push("");

  if (project.description !== null) {
    lines.push(`> ${project.description.replaceAll(/\s+/gu, " ").trim()}`, "");
  }

  const body = project.bodyMd?.trim() ?? "";

  lines.push(
    body === ""
      ? "（暂无详细说明）"
      : absolutizeMarkdownUrls(admonitionsAsBlockquotes(body), projectUrl),
    "",
    "---",
    ""
  );

  return lines;
};

const albumLines = (album: SiteAlbum, origin: string): string[] => {
  const lines = [
    `## 相册：${album.title}`,
    "",
    `- URL: ${absoluteUrl(origin, contentPath("/albums", album))}`,
  ];

  if (album.date !== null) {
    lines.push(`- 日期: ${album.date}`);
  }

  if (album.tags.length > 0) {
    lines.push(`- 标签: ${album.tags.join(", ")}`);
  }

  lines.push("");

  if (album.description !== null) {
    lines.push(`> ${album.description.replaceAll(/\s+/gu, " ").trim()}`, "");
  }

  lines.push("---", "");

  return lines;
};

const toolboxLines = (
  origin: string,
  tools: ToolRow[],
  devices: DeviceRow[],
  skills: SkillRow[],
  friends: FriendRow[]
): string[] => {
  const lines = [
    "## 工具箱",
    "",
    `- URL: ${absoluteUrl(origin, "/toolbox")}`,
    "",
  ];

  if (tools.length > 0) {
    lines.push("### 工具", "");

    for (const tool of tools) {
      const meta = [tool.category, tool.link].filter((part) => part !== null);

      lines.push(
        `- ${tool.name}${meta.length === 0 ? "" : ` — ${meta.join(" — ")}`}${
          tool.description === null
            ? ""
            : `：${excerptOf(tool.description, 160)}`
        }`
      );
    }

    lines.push("");
  }

  if (devices.length > 0) {
    lines.push("### 设备", "");

    for (const device of devices) {
      const meta = [
        device.brand,
        device.category,
        device.status,
        device.specs === null
          ? null
          : Object.entries(device.specs)
              .map(([name, value]) => `${name} ${value}`.trim())
              .join("，"),
      ].filter((part) => part !== null && part !== "");

      lines.push(
        `- ${device.name}${meta.length === 0 ? "" : ` — ${meta.join(" — ")}`}`
      );
    }

    lines.push("");
  }

  if (skills.length > 0) {
    lines.push("### 技能", "");

    for (const skill of skills) {
      const level = skill.levelLabel ?? `${skill.level}/100`;

      lines.push(`- ${skill.name}: ${skill.category} — ${level}`);
    }

    lines.push("");
  }

  if (friends.length > 0) {
    lines.push("### 友链", "");

    for (const friend of friends) {
      lines.push(
        `- [${friend.name}](${friend.url})${
          friend.description === null
            ? ""
            : `: ${excerptOf(friend.description, 120)}`
        }`
      );
    }

    lines.push("");
  }

  lines.push("---", "");

  return lines;
};

const GET = async (request: Request): Promise<Response> => {
  const origin = await siteOrigin();

  const [
    profile,
    posts,
    projects,
    albums,
    micro,
    diary,
    timeline,
    changelog,
    tools,
    devices,
    skills,
    friends,
  ] = await Promise.all([
    loadSiteProfile(),
    loadAllPosts(),
    loadAllProjects(),
    loadAlbums(),
    loadAllRows(
      async (page) =>
        await serverCall.content.micro.list({ page, pageSize: 100 })
    ),
    loadAllRows(
      async (page) => await serverCall.media.diary.list({ page, pageSize: 100 })
    ),
    loadAllRows(
      async (page) =>
        await serverCall.media.timeline.list({ page, pageSize: 100 })
    ),
    loadAllRows(
      async (page) =>
        await serverCall.content.changelog.list({ page, pageSize: 100 })
    ),
    loadAllRows(
      async (page) =>
        await serverCall.content.tools.list({ page, pageSize: 100 })
    ),
    loadAllRows(
      async (page) =>
        await serverCall.media.devices.list({ page, pageSize: 100 })
    ),
    serverCall.content.skills.list(),
    serverCall.content.friends.list(),
  ]);

  const site = describeSite(profile);
  const latest = posts.slice(0, POST_LIMIT);

  const bodies = new Map(
    await Promise.all(
      latest.map(
        async (post) =>
          [
            contentSegment(post),
            await loadPostBody(contentSegment(post)),
          ] as const
      )
    )
  );

  const lines = [
    `# ${site.title}`,
    "",
    `> ${site.tagline}`,
    "",
    site.description,
    "",
    `站点: ${absoluteUrl(origin, "/")}`,
    `语言: ${SITE_LANGUAGE}`,
    `作者: ${site.author}`,
    `文章数: ${latest.length} / 全站 ${posts.length}`,
    `文档: ${docs.length}`,
    `项目: ${projects.length}`,
    `相册: ${albums.length}`,
    `工具: ${tools.length}`,
    `设备: ${devices.length}`,
    `技能: ${skills.length}`,
    `友链: ${friends.length}`,
    `微言: ${Math.min(micro.length, MICRO_LIMIT)} / 全站 ${micro.length}`,
    `日记: ${Math.min(diary.length, DIARY_LIMIT)} / 全站 ${diary.length}`,
    `时间线: ${Math.min(timeline.length, TIMELINE_LIMIT)} / 全站 ${timeline.length}`,
    `更新日志: ${Math.min(changelog.length, CHANGELOG_LIMIT)} / 全站 ${changelog.length}`,
    "",
    "---",
    "",
  ];

  if (latest.length === 0) {
    lines.push("（当前没有已发布文章。）", "");
  }

  for (const post of latest) {
    lines.push(
      ...postLines(post, bodies.get(contentSegment(post))?.trim() ?? "", origin)
    );
  }

  for (const doc of docs) {
    lines.push(...docLines(doc, origin));
  }

  for (const project of projects) {
    lines.push(...projectLines(project, origin));
  }

  for (const album of albums) {
    lines.push(...albumLines(album, origin));
  }

  lines.push(...toolboxLines(origin, tools, devices, skills, friends));

  for (const entry of micro.slice(0, MICRO_LIMIT)) {
    lines.push(...microLines(entry));
  }

  for (const entry of diary.slice(0, DIARY_LIMIT)) {
    lines.push(...diaryLines(entry, origin));
  }

  for (const entry of timeline.slice(0, TIMELINE_LIMIT)) {
    lines.push(...timelineLines(entry, origin));
  }

  for (const entry of changelog.slice(0, CHANGELOG_LIMIT)) {
    lines.push(...changelogLines(entry, origin));
  }

  return conditionalTextResponse(request, lines.join("\n"), {
    cacheControl: "public, max-age=0, s-maxage=1800",
    contentType: "text/plain; charset=utf-8",
  });
};

export { GET };
