"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitEvent } from "react";

import { Input } from "@hataraku/ui/components/input";
import { Label } from "@hataraku/ui/components/label";

import {
  FormActions,
  FormFailure,
  firstFailure,
  optionalText,
  splitTags,
  useUnsavedChanges,
} from "#src/components/admin-form-parts.tsx";
import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { ImageUploader } from "#src/components/image-uploader.tsx";
import { api } from "#src/lib/api.ts";

export interface EditableFriend {
  avatarKey: string | null;
  avatarUrl: string | null;
  description: string | null;
  id: string;
  name: string;
  published: boolean;
  slug: string;
  sortOrder: number;
  tags: string[];
  url: string;
}

interface FriendForm {
  avatarKey: string;
  avatarUrl: string;
  description: string;
  name: string;
  published: boolean;
  slug: string;
  sortOrder: string;
  tags: string;
  url: string;
}

const EMPTY_FORM: FriendForm = {
  avatarKey: "",
  avatarUrl: "",
  description: "",
  name: "",
  published: true,
  slug: "",
  sortOrder: "0",
  tags: "",
  url: "",
};

const initialForm = (friend: EditableFriend | null): FriendForm => {
  if (friend === null) {
    return EMPTY_FORM;
  }

  return {
    avatarKey: friend.avatarKey ?? "",
    avatarUrl: friend.avatarUrl ?? "",
    description: friend.description ?? "",
    name: friend.name,
    published: friend.published,
    slug: friend.slug,
    sortOrder: String(friend.sortOrder),
    tags: friend.tags.join(", "),
    url: friend.url,
  };
};

const toPayload = (form: FriendForm) => ({
  avatarKey: optionalText(form.avatarKey),
  avatarUrl: optionalText(form.avatarUrl),
  description: optionalText(form.description),
  name: form.name,
  published: form.published,
  slug: form.slug,
  sortOrder: Number(form.sortOrder),
  tags: splitTags(form.tags),
  url: form.url,
});

/** The friend form: one site on the links shelf. */
export const FriendEditor = ({ friend }: { friend: EditableFriend | null }) => {
  const router = useRouter();
  const [form, setForm] = useState<FriendForm>(() => initialForm(friend));

  const patch = (changes: Partial<FriendForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const create = useMutation(
    api.content.friends.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/friends/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.content.friends.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.content.friends.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/friends");
      },
    })
  );

  const unsaved = useUnsavedChanges(
    JSON.stringify(form),
    create.isPending || update.isPending,
    update.isSuccess || create.isSuccess
  );

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (friend === null) {
      create.mutate(toPayload(form));

      return;
    }

    update.mutate({ ...toPayload(form), id: friend.id });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="friend-name">名称</Label>
          <Input
            id="friend-name"
            onChange={(event) => {
              patch({ name: event.target.value });
            }}
            required
            value={form.name}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="friend-slug">Slug</Label>
          <Input
            id="friend-slug"
            onChange={(event) => {
              patch({ slug: event.target.value });
            }}
            placeholder="留空按名称生成"
            value={form.slug}
          />
        </div>

        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="friend-url">站点地址</Label>
          <Input
            id="friend-url"
            onChange={(event) => {
              patch({ url: event.target.value });
            }}
            placeholder="https://…"
            required
            type="url"
            value={form.url}
          />
        </div>

        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="friend-avatar-url">头像地址</Label>
          <Input
            id="friend-avatar-url"
            onChange={(event) => {
              patch({ avatarUrl: event.target.value });
            }}
            placeholder="https://…，留空用上传的头像"
            type="url"
            value={form.avatarUrl}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="friend-sort-order">排序权重</Label>
          <Input
            id="friend-sort-order"
            min={0}
            onChange={(event) => {
              patch({ sortOrder: event.target.value });
            }}
            type="number"
            value={form.sortOrder}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="friend-tags">标签</Label>
          <Input
            id="friend-tags"
            onChange={(event) => {
              patch({ tags: event.target.value });
            }}
            placeholder="blog, design"
            value={form.tags}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="friend-description">简介</Label>
        <textarea
          className={`${fieldSurface} min-h-20 px-3 py-2 text-sm`}
          id="friend-description"
          onChange={(event) => {
            patch({ description: event.target.value });
          }}
          value={form.description}
        />
      </div>

      <ImageUploader
        label="头像"
        onChange={(key) => {
          patch({ avatarKey: key, avatarUrl: "" });
        }}
        prefix="friends"
        scope={form.slug}
        value={form.avatarKey}
      />

      <label
        className="flex items-center gap-2 text-sm"
        htmlFor="friend-published"
      >
        <input
          checked={form.published}
          className={checkboxClass}
          id="friend-published"
          onChange={(event) => {
            patch({ published: event.target.checked });
          }}
          type="checkbox"
        />
        前台可见
      </label>

      <FormFailure
        message={firstFailure([create.error, update.error, remove.error])}
      />

      <FormActions
        dirty={unsaved}
        deleteLabel={friend === null ? undefined : "删除"}
        isCreating={create.isPending}
        isDeleting={remove.isPending}
        isSaving={update.isPending}
        onDelete={
          friend === null
            ? undefined
            : () => {
                remove.mutate({ id: friend.id });
              }
        }
        submitLabel={friend === null ? "创建" : "保存"}
      />
    </form>
  );
};
