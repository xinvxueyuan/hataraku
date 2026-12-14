import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminBackLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { TimelineEditor } from "#src/components/timeline-editor.tsx";
import type { EditableTimelineEntry } from "#src/components/timeline-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/timeline";

type LoadedEntry = Awaited<ReturnType<typeof serverCall.media.timeline.byId>>;

const toEditable = (entry: LoadedEntry): EditableTimelineEntry => ({
  category: entry.category,
  date: entry.date,
  description: entry.description,
  highlight: entry.highlight,
  id: entry.id,
  link: entry.link,
  published: entry.published,
  slug: entry.slug,
  sortOrder: entry.sortOrder,
  title: entry.title,
});

/** The timeline editor. `/new` opens an empty form; every other id loads that row. */
const AdminTimelineEditorPage = async ({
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
          description="添加一个时间线节点，保存后会回到编辑页。"
          title="新建时间线"
        />
        <AdminBackLink href={PATH} />
        <TimelineEditor entry={null} />
      </div>
    );
  }

  let forbidden = false;
  let entry: LoadedEntry | null = null;

  try {
    entry = await serverCall.media.timeline.byId({ id });
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else if (isMissingPost(error)) {
      notFound();
    } else {
      throw error;
    }
  }

  if (forbidden || entry === null) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="修改这条时间线记录的日期、分类与说明。"
        title="编辑时间线"
      />
      <AdminBackLink href={PATH} />
      <TimelineEditor entry={toEditable(entry)} />
    </div>
  );
};

export default AdminTimelineEditorPage;
