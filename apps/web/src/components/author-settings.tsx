"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { z } from "zod";

import type { UserRole } from "@hataraku/db/schema/authors";

import { client } from "#src/lib/api.ts";
import { authClient } from "#src/lib/auth-client.ts";

const inputClass =
  "border-input bg-card min-h-11 w-full rounded-lg border px-3 py-2 text-base";

const buttonClass =
  "action-button inline-flex min-h-11 items-center px-4 text-sm font-semibold";

const field = (form: FormData, key: string) => {
  const value = z.string().safeParse(form.get(key));

  if (!value.success) {
    throw new TypeError("表单内容不完整，请刷新页面后重试。");
  }

  return value.data;
};

const useAction = () => {
  const router = useRouter();

  const mutation = useMutation({
    mutationFn: async (action: () => Promise<{ ok: boolean }>) =>
      await action(),
    onSuccess: () => {
      router.refresh();
    },
  });

  return {
    busy: mutation.isPending,
    message:
      mutation.error?.message ?? (mutation.isSuccess ? "操作已完成。" : ""),
    run: mutation.mutate,
  };
};

export const InviteActions = ({
  email,
  verified,
  invited,
}: {
  email: string;
  verified: boolean;
  invited: boolean;
}) => {
  const { busy, message, run } = useAction();

  const verify = async () => {
    const { error } = await authClient.sendVerificationEmail({
      callbackURL: "/settings",
      email,
    });

    if (error !== null) {
      throw new Error(error.message ?? "验证邮件发送失败。");
    }

    return { ok: true };
  };

  return (
    <div className="flex flex-col items-start gap-3">
      {verified ? null : (
        <button
          className={buttonClass}
          disabled={busy}
          onClick={() => {
            run(verify);
          }}
          type="button"
        >
          发送邮箱验证邮件
        </button>
      )}
      {invited ? (
        <button
          className={buttonClass}
          disabled={busy || !verified}
          onClick={() => {
            run(async () => await client.authors.acceptInvite());
          }}
          type="button"
        >
          接受作者邀请
        </button>
      ) : null}
      <p aria-live="polite" className="text-muted-foreground text-sm">
        {message}
      </p>
    </div>
  );
};

export const AuthorProfileForm = ({
  profile,
  userId,
}: {
  profile: {
    bio: string | null;
    displayName: string;
    links: string[];
    slug: string;
  };
  userId?: string;
}) => {
  const { busy, message, run } = useAction();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    run(async () => {
      const bio = field(form, "bio");

      const data = {
        bio: bio === "" ? null : bio,
        displayName: field(form, "displayName"),
        links: field(form, "links")
          .split("\n")
          .map((link) => link.trim())
          .filter((link) => link !== ""),
        slug: field(form, "slug"),
      };

      return userId === undefined
        ? await client.authors.updateProfile(data)
        : await client.authors.editProfile({ ...data, userId });
    });
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <label className="grid gap-1 text-sm">
        显示名称
        <input
          className={inputClass}
          defaultValue={profile.displayName}
          name="displayName"
          required
        />
      </label>
      <label className="grid gap-1 text-sm">
        作者地址
        <input
          className={inputClass}
          defaultValue={profile.slug}
          name="slug"
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          required
        />
      </label>
      <label className="grid gap-1 text-sm">
        简介
        <textarea
          className={inputClass}
          defaultValue={profile.bio ?? ""}
          name="bio"
          rows={4}
        />
      </label>
      <label className="grid gap-1 text-sm">
        外链，每行一个
        <textarea
          className={inputClass}
          defaultValue={profile.links.join("\n")}
          name="links"
          rows={3}
        />
      </label>
      <button className={buttonClass} disabled={busy} type="submit">
        保存作者资料
      </button>
      <p aria-live="polite" className="text-muted-foreground text-sm">
        {message}
      </p>
    </form>
  );
};

const roleSchema = z.enum(["reader", "author", "editor", "admin"]);

const labels: Record<UserRole, string> = {
  admin: "管理员",
  author: "作者",
  editor: "编辑",
  reader: "读者",
};

export const ManageAuthor = ({
  account,
}: {
  account: {
    userId: string;
    email: string;
    name: string;
    role: UserRole | null;
    slug: string | null;
    displayName: string | null;
    bio: string | null;
    links: string[] | null;
  };
}) => {
  const { busy, message, run } = useAction();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    run(async () => {
      const role = roleSchema.safeParse(field(form, "role"));

      if (!role.success) {
        throw new Error("角色无效，请刷新页面后重试。");
      }

      return await client.authors.setRole({
        role: role.data,
        userId: account.userId,
      });
    });
  };

  return (
    <div className="content-row py-4">
      <form className="flex flex-wrap items-center gap-3" onSubmit={submit}>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{account.name}</p>
          <p className="text-muted-foreground text-sm wrap-anywhere">
            {account.email}
          </p>
        </div>
        <select
          aria-label={`设置 ${account.name} 的角色`}
          className={inputClass}
          defaultValue={account.role ?? "reader"}
          name="role"
        >
          {roleSchema.options.map((role) => (
            <option key={role} value={role}>
              {labels[role]}
            </option>
          ))}
        </select>
        <button className={buttonClass} disabled={busy} type="submit">
          保存角色
        </button>
        <p aria-live="polite" className="text-muted-foreground text-sm">
          {message}
        </p>
      </form>
      {account.slug !== null && account.displayName !== null ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm">编辑作者资料</summary>
          <div className="mt-3 max-w-xl">
            <AuthorProfileForm
              userId={account.userId}
              profile={{
                bio: account.bio,
                displayName: account.displayName,
                links: account.links ?? [],
                slug: account.slug,
              }}
            />
          </div>
        </details>
      ) : null}
    </div>
  );
};

export const InviteAuthor = () => {
  const { busy, message, run } = useAction();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    run(async () => {
      const email = field(form, "email");

      return await client.authors.invite({ email });
    });
  };

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <label className="grid gap-1 text-sm">
        邀请邮箱
        <input className={inputClass} name="email" required type="email" />
      </label>
      <button className={buttonClass} disabled={busy} type="submit">
        发送作者邀请
      </button>
      <p aria-live="polite" className="text-muted-foreground text-sm">
        {message}
      </p>
    </form>
  );
};
