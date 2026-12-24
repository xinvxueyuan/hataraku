import { AdminForbidden } from "#src/components/admin-forbidden.tsx";
import {
  InviteAuthor,
  ManageAuthor,
} from "#src/components/author-settings.tsx";
import { requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const AuthorsAdminPage = async () => {
  await requireSession("/settings/admin/authors");
  const { role } = await serverCall.authors.me();

  if (role !== "admin") {
    return <AdminForbidden />;
  }

  const accounts = await serverCall.authors.adminList();

  return (
    <section className="flex flex-col gap-8">
      <h1 className="font-heading text-3xl font-semibold">作者与邀请</h1>
      <section className="surface-panel flex flex-col gap-4 p-6">
        <h2 className="font-heading text-xl font-semibold">邀请作者</h2>
        <InviteAuthor />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-xl font-semibold">账号与角色</h2>
        {accounts.map((account) => (
          <ManageAuthor account={account} key={account.userId} />
        ))}
      </section>
    </section>
  );
};

export default AuthorsAdminPage;
