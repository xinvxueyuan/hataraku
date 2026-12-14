import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminBackLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { ToolEditor } from "#src/components/tool-editor.tsx";
import type { EditableTool } from "#src/components/tool-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/tools";

type LoadedTool = Awaited<ReturnType<typeof serverCall.content.tools.byId>>;

const toEditable = (tool: LoadedTool): EditableTool => ({
  category: tool.category,
  description: tool.description,
  featured: tool.featured,
  id: tool.id,
  link: tool.link,
  name: tool.name,
  published: tool.published,
  slug: tool.slug,
  sortOrder: tool.sortOrder,
  tags: tool.tags,
});

/** The tool editor. `/new` opens an empty form; every other id loads that row. */
const AdminToolEditorPage = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;

  await requireSession(PATH);

  if (id === "new") {
    return (
      <div className="grid gap-6" data-slot="settings-page">
        <SettingsPageHeader
          description="填好工具信息，保存后会跳到它的编辑页。"
          title="新建工具"
        />
        <AdminBackLink href={PATH} />
        <ToolEditor tool={null} />
      </div>
    );
  }

  let forbidden = false;
  let tool: LoadedTool | null = null;

  try {
    tool = await serverCall.content.tools.byId({ id });
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else if (isMissingPost(error)) {
      notFound();
    } else {
      throw error;
    }
  }

  if (forbidden || tool === null) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="改一个工具的分类、链接、标签与可见性。"
        title="编辑工具"
      />
      <AdminBackLink href={PATH} />
      <ToolEditor tool={toEditable(tool)} />
    </div>
  );
};

export default AdminToolEditorPage;
