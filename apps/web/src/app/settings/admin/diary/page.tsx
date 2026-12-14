import Link from "next/link";

import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { microTitle } from "#src/lib/micro-title.ts";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/diary";

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const displayDate = (entry: { createdAt: Date; date: string | null }): string =>
  dateFormatter.format(
    entry.date === null ? entry.createdAt : new Date(`${entry.date}T00:00:00Z`)
  );

/** The diary index, drafts included, newest first. */
const AdminDiaryPage = async () => {
  await requireSession(PATH);

  let forbidden = false;

  let entries: Awaited<
    ReturnType<typeof serverCall.media.diary.adminList>
  > | null = null;

  try {
    entries = await serverCall.media.diary.adminList();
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
        description="按日期记录的生活片段、心情、天气与地点。"
        title="日记"
      />

      <Card>
        {entries.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">
            还没有日记。先记下今天。
          </p>
        ) : (
          <ul className="divide-y" data-slot="admin-diary-list">
            {entries.map((entry) => (
              <li
                className="flex flex-wrap items-center gap-3 px-4 py-3"
                key={entry.id}
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <Link
                    className="truncate font-medium hover:underline"
                    href={`${PATH}/${entry.id}`}
                  >
                    {entry.title ?? microTitle(entry.content, 40)}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {displayDate(entry)}
                    {entry.mood === null ? "" : ` · ${entry.mood}`}
                    {entry.location === null
                      ? ""
                      : ` · ${entry.location}`} ·{" "}
                    {`/diary/${entry.slug}`}
                  </span>
                </div>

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

export default AdminDiaryPage;
