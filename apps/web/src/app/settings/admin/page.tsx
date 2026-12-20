import Link from "next/link";

import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { baFocusRing } from "#src/components/ba-focus.ts";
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
