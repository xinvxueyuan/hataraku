import Link from "next/link";

import { Badge } from "@hataraku/ui/components/badge";
import { Card } from "@hataraku/ui/components/card";

import { AdminEmptyState } from "#src/components/admin-empty-state.tsx";
import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminCreateLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { rowLinkClass, statusPillClass } from "#src/components/admin-styles.ts";
import { formatDisplayDate } from "#src/components/display-date.ts";
import { timelineCategoryLabel } from "#src/lib/content-labels.ts";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/timeline";

/** The timeline index: every entry, drafts included, newest first. */
const AdminTimelinePage = async () => {
  await requireSession(PATH);

  let forbidden = false;

  let entries: Awaited<
    ReturnType<typeof serverCall.media.timeline.adminList>
  > | null = null;

  try {
    entries = await serverCall.media.timeline.adminList();
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else {
      throw error;
    }
  }

  if (forbidden || entries === null) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        action={<AdminCreateLink href={`${PATH}/new`} label="新建" />}
        description="关于页的时间线，记录里程碑、生活与项目节点。"
        title="时间线"
      />

      {entries.length === 0 ? (
        <AdminEmptyState>还没有时间线记录。先添加一个里程碑。</AdminEmptyState>
      ) : (
        <Card>
          <ul className="divide-y" data-slot="admin-timeline-list">
            {entries.map((entry) => (
              <li
                className="flex flex-wrap items-center gap-3 px-4 py-3"
                key={entry.id}
              >
                <time
                  className="text-muted-foreground w-24 shrink-0 text-xs tabular-nums"
                  dateTime={entry.date ?? undefined}
                >
                  {entry.date === null
                    ? formatDisplayDate(entry.createdAt)
                    : formatDisplayDate(entry.date)}
                </time>

                <div className="grid min-w-0 flex-1 gap-0.5">
                  <Link
                    className={`${rowLinkClass} truncate`}
                    href={`${PATH}/${entry.id}`}
                  >
                    {entry.title}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {timelineCategoryLabel(entry.category)} ·{" "}
                    {`/about#timeline-${entry.slug}`}
                  </span>
                </div>

                {entry.highlight ? <Badge>里程碑</Badge> : null}
                <span className={statusPillClass(entry.published)}>
                  {entry.published ? "已发布" : "草稿"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};

export default AdminTimelinePage;
