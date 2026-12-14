import Link from "next/link";

import { Badge } from "@hataraku/ui/components/badge";
import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/friends";

/** The friends shelf index, drafts included. */
const AdminFriendsPage = async () => {
  await requireSession(PATH);

  let forbidden = false;

  let friends: Awaited<
    ReturnType<typeof serverCall.content.friends.adminList>
  > | null = null;

  try {
    friends = await serverCall.content.friends.adminList();
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else {
      throw error;
    }
  }

  if (forbidden || friends === null) {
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
        description="常读的站点与写字的人。"
        title="友链"
      />

      <Card>
        {friends.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">
            还没有友链。先添加一个。
          </p>
        ) : (
          <ul className="divide-y" data-slot="admin-friend-list">
            {friends.map((friend) => (
              <li
                className="flex flex-wrap items-center gap-3 px-4 py-3"
                key={friend.id}
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <Link
                    className="truncate font-medium hover:underline"
                    href={`${PATH}/${friend.id}`}
                  >
                    {friend.name}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {friend.url}
                  </span>
                </div>

                {friend.tags.length === 0 ? null : (
                  <Badge variant="outline">{friend.tags[0]}</Badge>
                )}
                <span
                  className={
                    friend.published
                      ? "bg-success/15 text-success rounded-full px-2 py-0.5 text-xs font-medium"
                      : "bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium"
                  }
                >
                  {friend.published ? "已发布" : "草稿"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default AdminFriendsPage;
