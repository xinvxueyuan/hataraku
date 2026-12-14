import Link from "next/link";

import { Badge } from "@hataraku/ui/components/badge";
import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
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
        action={
          <Link
            className="bg-primary text-primary-foreground inline-flex h-9 items-center rounded-md px-4 text-sm font-medium"
            href={`${PATH}/new`}
          >
            新建
          </Link>
        }
        description="关于页的时间线，记录里程碑、生活与项目节点。"
        title="时间线"
      />

      <Card>
        {entries.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">
            还没有时间线记录。先添加一个里程碑。
          </p>
        ) : (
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
                    className="truncate font-medium hover:underline"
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
                <span
                  className={
                    entry.published
                      ? "bg-success/15 text-success rounded-full px-2 py-0.5 text-xs font-medium"
                      : "bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium"
                  }
                >
                  {entry.published ? "已发布" : "草稿"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default AdminTimelinePage;
