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
        action={<AdminCreateLink href={`${PATH}/new`} label="新建" />}
        description="日常在用的软件、终端与编辑器。"
        title="工具"
      />

      {tools.length === 0 ? (
        <AdminEmptyState>还没有收录工具。先添加一个。</AdminEmptyState>
      ) : (
        <Card>
          <ul className="divide-y" data-slot="admin-tool-list">
            {tools.map((tool) => (
              <li
                className="flex flex-wrap items-center gap-3 px-4 py-3"
                key={tool.id}
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <Link
                    className={`${rowLinkClass} truncate`}
                    href={`${PATH}/${tool.id}`}
                  >
                    {tool.name}
                  </Link>
                  <span className="text-muted-foreground truncate text-xs">
                    {toolCategoryLabel(tool.category)} · /toolbox/tools
                  </span>
                </div>

                {tool.featured ? <Badge variant="outline">精选</Badge> : null}
                <span className={statusPillClass(tool.published)}>
                  {tool.published ? "已发布" : "草稿"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};

export default AdminToolsPage;
