import Link from "next/link";

import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { baFocusRing } from "#src/components/ba-focus.ts";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * The writing desk: every admin surface, one line about what it is for, and the counts that matter
 * while writing (how much is still a draft).
 *
 * The counts come from the same procedures the lists use, so an entry can never disagree with the
 * page it opens.
 */
const AdminIndexPage = async () => {
  await requireSession("/settings/admin");

  let forbidden = false;

  let counts: {
    albums: number;
    changelog: number;
    diary: number;
    devices: number;
    drafts: number;
    friends: number;
    micro: number;
    posts: number;
    projects: number;
    skills: number;
    timeline: number;
    tools: number;
  } | null = null;

  try {
    const [
      postStats,
      micro,
      diary,
      projects,
      changelog,
      albums,
      timeline,
      tools,
      devices,
      skills,
      friends,
    ] = await Promise.all([
      serverCall.posts.adminStats(),
      serverCall.content.micro.adminList({ pageSize: 1 }),
      serverCall.media.diary.adminList(),
      serverCall.content.projects.adminList({ pageSize: 1 }),
      serverCall.content.changelog.adminList({ pageSize: 1 }),
      serverCall.media.albums.adminList({ pageSize: 1 }),
      serverCall.media.timeline.adminList(),
      serverCall.content.tools.adminList(),
      serverCall.media.devices.adminList(),
      serverCall.content.skills.adminList(),
      serverCall.content.friends.adminList(),
    ]);

    counts = {
      albums: albums.total,
      changelog: changelog.total,
      devices: devices.length,
      diary: diary.length,
      drafts: postStats.drafts,
      friends: friends.length,
      micro: micro.total,
      posts: postStats.total,
      projects: projects.total,
      skills: skills.length,
      timeline: timeline.length,
      tools: tools.length,
    };
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else {
      throw error;
    }
  }

  if (forbidden || counts === null) {
    return <AdminForbidden />;
  }

  const spaces = [
    {
      count: `${counts.posts} 篇 · 草稿 ${counts.drafts}`,
      description: "长文，正文是 MDX；保存、发布与分类标签都在这里。",
      href: "/settings/admin/posts",
      label: "文章",
    },
    {
      count: `${counts.micro} 条`,
      description: "短句与碎片，纯文本，读者在「微言」里看到。",
      href: "/settings/admin/micro",
      label: "微言",
    },
    {
      count: `${counts.diary} 条`,
      description: "按日期记录的生活片段，含心情、天气、地点与图片。",
      href: "/settings/admin/diary",
      label: "日记",
    },
    {
      count: `${counts.projects} 个`,
      description: "项目与实验，含状态、排序和封面。",
      href: "/settings/admin/projects",
      label: "项目",
    },
    {
      count: `${counts.changelog} 条`,
      description: "版本记录，发版时记一条。",
      href: "/settings/admin/changelog",
      label: "更新日志",
    },
    {
      count: `${counts.albums} 本`,
      description: "影像集与照片，含封面、拍摄日期和画廊顺序。",
      href: "/settings/admin/albums",
      label: "相册",
    },
    {
      count: `${counts.timeline} 条`,
      description: "关于页的时间线，记录里程碑、生活与项目节点。",
      href: "/settings/admin/timeline",
      label: "时间线",
    },
    {
      count: `${counts.tools} 个`,
      description: "日常在用的软件、终端与编辑器。",
      href: "/settings/admin/tools",
      label: "工具",
    },
    {
      count: `${counts.devices} 台`,
      description: "手边的机器，连同照片、规格与状态。",
      href: "/settings/admin/devices",
      label: "设备",
    },
    {
      count: `${counts.skills} 项`,
      description: "按分类整理的技术栈与熟练度。",
      href: "/settings/admin/skills",
      label: "技能",
    },
    {
      count: `${counts.friends} 位`,
      description: "常读的站点与写字的人，含头像和标签。",
      href: "/settings/admin/friends",
      label: "友链",
    },
    {
      count: null,
      description: "站点名称、简介与作者信息，影响页脚和元数据。",
      href: "/settings/admin/profile",
      label: "站点",
    },
    {
      count: null,
      description: "登录会话与两步验证状态。",
      href: "/settings/security",
      label: "安全",
    },
    {
      count: null,
      description: "修改登录密码。",
      href: "/settings/password",
      label: "密码",
    },
    {
      count: null,
      description: "两步验证的设置与恢复码。",
      href: "/settings/two-factor",
      label: "两步验证",
    },
  ] as const;

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="写作、站点资料与账号设置，全部入口都在这里。"
        title="写作后台"
      />
      <ul className="grid gap-4 sm:grid-cols-2" data-slot="admin-index">
        {spaces.map((space) => (
          <li key={space.href}>
            <Card>
              <Link
                className={`${baFocusRing} mx-1.5 grid gap-1 rounded-lg px-4 py-4 hover:underline`}
                href={space.href}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-heading text-lg font-bold tracking-tight">
                    {space.label}
                  </span>
                  {space.count === null ? null : (
                    <span className="ba-chip tabular-nums">{space.count}</span>
                  )}
                </span>
                <span className="text-muted-foreground text-sm">
                  {space.description}
                </span>
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default AdminIndexPage;
