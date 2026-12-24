import Link from "next/link";
import { redirect } from "next/navigation";

import {
  AuthorProfileForm,
  InviteActions,
} from "#src/components/author-settings.tsx";
import { requireSession } from "#src/server/admin.ts";
import { serverCall } from "#src/server/query.ts";

const SettingsIndex = async ({
  searchParams,
}: {
  searchParams: Promise<{ account?: string | string[] }>;
}) => {
  const session = await requireSession("/settings");
  const { role, invited } = await serverCall.authors.me();
  const { account } = await searchParams;

  if (role !== "reader" && account !== "1") {
    redirect("/settings/admin");
  }

  const profile =
    role === "reader"
      ? null
      : await serverCall.authors.byUserId({ userId: session.user.id });

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-muted-foreground font-mono text-xs tracking-widest">
          ACCOUNT / 玖弦小站
        </p>
        <h1 className="font-heading text-3xl font-semibold">账号设置</h1>
        <p className="text-muted-foreground">
          {session.user.name} · {session.user.email}
        </p>
      </header>
      <section className="surface-panel flex flex-col gap-4 p-6">
        <h2 className="font-heading text-xl font-semibold">邮箱与邀请</h2>
        <p className="text-muted-foreground text-sm">
          {session.user.emailVerified ? "邮箱已验证" : "邮箱尚未验证"}
        </p>
        <InviteActions
          email={session.user.email}
          invited={invited}
          verified={session.user.emailVerified}
        />
      </section>
      {profile === null ? null : (
        <section className="surface-panel flex flex-col gap-4 p-6">
          <h2 className="font-heading text-xl font-semibold">作者资料</h2>
          <AuthorProfileForm profile={profile} />
          <Link className="text-ring text-sm underline" href="/settings/admin">
            进入编辑台 →
          </Link>
        </section>
      )}
      <Link className="text-ring text-sm underline" href="/settings/security">
        管理登录会话与安全
      </Link>
    </section>
  );
};

export default SettingsIndex;
