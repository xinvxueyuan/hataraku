import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminBackLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { DiaryEditor } from "#src/components/diary-editor.tsx";
import type { EditableDiaryEntry } from "#src/components/diary-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/diary";

type LoadedEntry = Awaited<ReturnType<typeof serverCall.media.diary.byId>>;

const toEditable = (entry: LoadedEntry): EditableDiaryEntry => ({
  content: entry.content,
  date: entry.date,
  id: entry.id,
  imageKeys: entry.imageKeys,
  location: entry.location,
  mood: entry.mood,
  published: entry.published,
  slug: entry.slug,
  tags: entry.tags,
  title: entry.title,
  weather: entry.weather,
});

/** The diary editor. `/new` opens an empty form; every other id loads that entry. */
const AdminDiaryEditorPage = async ({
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
          description="记下今天，保存后会跳到它的编辑页。"
          title="新建日记"
        />
        <AdminBackLink href={PATH} />
        <DiaryEditor entry={null} />
      </div>
    );
  }

  let forbidden = false;
  let entry: LoadedEntry | null = null;

  try {
    entry = await serverCall.media.diary.byId({ id });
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
        description="改这一天的正文、心情、天气、地点与可见性。"
        title="编辑日记"
      />
      <AdminBackLink href={PATH} />
      <DiaryEditor entry={toEditable(entry)} />
    </div>
  );
};

export default AdminDiaryEditorPage;
