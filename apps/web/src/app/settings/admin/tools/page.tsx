import Link from "next/link";

import { Badge } from "@hataraku/ui/components/badge";
import { Card } from "@hataraku/ui/components/card";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import { SettingsPageHeader } from "#src/components/admin-page-shell.tsx";
import { toolCategoryLabel } from "#src/lib/content-labels.ts";
import { isForbidden, requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/tools";

/** The tool shelf index, drafts included. */
const AdminToolsPage = async () => {
  await requireSession(PATH);

  let forbidden = false;

  let tools: Awaited<
    ReturnType<typeof serverCall.content.tools.adminList>
  > | null = null;

  try {
    tools = await serverCall.content.tools.adminList();
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else {
      throw error;
    }
  }

  if (forbidden || tools === null) {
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
        description="日常在用的软件、终端与编辑器。"
        title="工具"
      />

      <Card>
        {tools.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">
            还没有收录工具。先添加一个。
          </p>
        ) : (
          <ul className="divide-y" data-slot="admin-tool-list">
            {tools.map((tool) => (
              <li
                className="flex flex-wrap items-center gap-3 px-4 py-3"
                key={tool.id}
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <Link
                    className="truncate font-medium hover:underline"
                    href={`${PATH}/${tool.id}`}
                  >
                    {tool.name}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {toolCategoryLabel(tool.category)} · /toolbox/tools
                  </span>
                </div>

                {tool.featured ? <Badge variant="outline">精选</Badge> : null}
                <span
                  className={
                    tool.published
                      ? "bg-success/15 text-success rounded-full px-2 py-0.5 text-xs font-medium"
                      : "bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium"
                  }
                >
                  {tool.published ? "已发布" : "草稿"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};

export default AdminToolsPage;
