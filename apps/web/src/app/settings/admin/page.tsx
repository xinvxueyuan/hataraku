import Link from "next/link";

import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { focusRing } from "#src/components/focus-ring.ts";
import { SETTINGS_OVERVIEW } from "#src/lib/settings-registry.ts";
import type { SettingsOverviewCounts } from "#src/lib/settings-registry.ts";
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
  const { role } = await serverCall.authors.me();

  if (role === "reader") {
    return <AdminForbidden />;
  }

  if (role !== "admin") {
    const stats = await serverCall.posts.adminStats();

    const sections = SETTINGS_OVERVIEW.filter(
      (section) =>
        [
          "/settings/admin/posts",
          "/settings/admin/micro",
          "/settings/admin/diary",
          "/settings/admin/projects",
          "/settings/admin/albums",
          "/settings/admin/changelog",
        ].includes(section.href) ||
        (role === "editor" && section.href === "/settings/admin/taxonomy")
    );

    return (
      <section className="flex flex-col gap-6">
        <SettingsPageHeader
          title={role === "author" ? "我的内容" : "编辑台"}
          description={`文章 ${stats.total} 篇，草稿 ${stats.drafts} 篇。`}
        />
        <ul className="grid gap-4 sm:grid-cols-2">
          {sections.map((section) => (
            <li className="surface-panel" key={section.href}>
              <Link className="flex flex-col gap-2 p-6" href={section.href}>
                <span className="font-heading text-xl font-semibold">
                  {section.label}
                </span>
                <span className="text-muted-foreground text-sm">
                  {section.overview.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  let forbidden = false;

  let counts: SettingsOverviewCounts | null = null;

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

  const overviewCounts = counts;

  const spaces = SETTINGS_OVERVIEW.map((section) => ({
    count: section.overview.count(overviewCounts),
    description: section.overview.description,
    href: section.href,
    label: section.label,
  }));

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="写作、站点资料与账号设置，全部入口都在这里。"
        title="写作后台"
      />
      <ul className="grid gap-4 sm:grid-cols-2" data-slot="admin-index">
        <li>
          <Card>
            <Link
              className={`${focusRing} mx-1.5 grid gap-1 rounded-lg px-4 py-4 hover:underline`}
              href="/settings?account=1"
            >
              <span className="font-heading text-lg font-bold">账号资料</span>
              <span className="text-muted-foreground text-sm">
                管理个人账号资料。
              </span>
            </Link>
          </Card>
        </li>
        {spaces.map((space) => (
          <li key={space.href}>
            <Card>
              <Link
                className={`${focusRing} mx-1.5 grid gap-1 rounded-lg px-4 py-4 hover:underline`}
                href={space.href}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-heading text-lg font-bold tracking-tight">
                    {space.label}
                  </span>
                  {space.count === null ? null : (
                    <span className="label-chip tabular-nums">
                      {space.count}
                    </span>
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
