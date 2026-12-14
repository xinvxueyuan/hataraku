import { notFound } from "next/navigation";

import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  AdminBackLink,
  SettingsPageHeader,
} from "#src/components/admin-page-shell.tsx";
import { FriendEditor } from "#src/components/friend-editor.tsx";
import type { EditableFriend } from "#src/components/friend-editor.tsx";
import {
  isForbidden,
  isMissingPost,
  requireSession,
} from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const PATH = "/settings/admin/friends";

type LoadedFriend = Awaited<ReturnType<typeof serverCall.content.friends.byId>>;

const toEditable = (friend: LoadedFriend): EditableFriend => ({
  avatarKey: friend.avatarKey,
  avatarUrl: friend.avatarUrl,
  description: friend.description,
  id: friend.id,
  name: friend.name,
  published: friend.published,
  slug: friend.slug,
  sortOrder: friend.sortOrder,
  tags: friend.tags,
  url: friend.url,
});

/** The friend editor. `/new` opens an empty form; every other id loads that row. */
const AdminFriendEditorPage = async ({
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
          description="填好友链信息，保存后会跳到它的编辑页。"
          title="新建友链"
        />
        <AdminBackLink href={PATH} />
        <FriendEditor friend={null} />
      </div>
    );
  }

  let forbidden = false;
  let friend: LoadedFriend | null = null;

  try {
    friend = await serverCall.content.friends.byId({ id });
  } catch (error) {
    if (isForbidden(error)) {
      forbidden = true;
    } else if (isMissingPost(error)) {
      notFound();
    } else {
      throw error;
    }
  }

  if (forbidden || friend === null) {
    return <AdminForbidden />;
  }

  return (
    <div className="grid gap-6" data-slot="settings-page">
      <SettingsPageHeader
        description="改一个站点的地址、头像、标签与可见性。"
        title="编辑友链"
      />
      <AdminBackLink href={PATH} />
      <FriendEditor friend={toEditable(friend)} />
    </div>
  );
};

export default AdminFriendEditorPage;
