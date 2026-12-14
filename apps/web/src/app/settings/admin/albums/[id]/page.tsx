import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminBackLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { AlbumEditor } from "#src/components/album-editor.tsx";
import type { EditableAlbum } from "#src/components/album-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/albums";

interface PageProps {
  params: Promise<{ id: string }>;
}

const toEditable = (
  album: Awaited<ReturnType<typeof serverCall.media.albums.byId>>
): EditableAlbum => ({
  coverKey: album.coverKey,
  date: album.date,
  description: album.description,
  id: album.id,
  photos: album.photos.map((photo) => ({
    description: photo.description,
    height: photo.height,
    id: photo.id,
    imageKey: photo.imageKey,
    sortOrder: photo.sortOrder,
    takenAt: photo.takenAt,
    thumbKey: photo.thumbKey,
    title: photo.title,
    width: photo.width,
  })),
  published: album.published,
  slug: album.slug,
  sortOrder: album.sortOrder,
  tags: album.tags,
  title: album.title,
});

/**
 * The 相册 editor. `/new` opens an empty form; every other id loads that album and its photos. A
 * row that does not exist is a 404, and an account outside the allowlist gets the API's FORBIDDEN.
 */
const AdminAlbumEditorPage = async ({ params }: PageProps) => {
  const { id } = await params;

  await requireSession(PATH);

  if (id === "new") {
    return (
      <div className="grid gap-6" data-slot="settings-page">
        <SettingsPageHeader
          description="填好相册信息，保存后就能添加照片。"
          title="新建相册"
        />
        <AdminBackLink href={PATH} />
        <AlbumEditor album={null} />
      </div>
    );
  }

  const albumId = Number(id);

  if (!Number.isSafeInteger(albumId) || albumId < 1) {
    notFound();
  }

  let forbidden = false;

  let row: Awaited<ReturnType<typeof serverCall.media.albums.byId>> | null =
    null;

  try {
    row = await serverCall.media.albums.byId({ id: albumId });
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else if (isMissingPost(error)) {
      notFound();
    } else {
      throw error;
    }
  }

  if (forbidden) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="改相册信息、封面与照片顺序。"
        title="编辑相册"
      />
      <AdminBackLink href={PATH} />
      <AlbumEditor album={row === null ? null : toEditable(row)} />
    </div>
  );
};

export default AdminAlbumEditorPage;
