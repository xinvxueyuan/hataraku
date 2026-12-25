"use client";

import { useMutation } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ReactNode, SubmitEvent } from "react";

import { Button } from "@hataraku/ui/components/button";
import { Input } from "@hataraku/ui/components/input";
import { Label } from "@hataraku/ui/components/label";

import { fromDateInput, toDateInput } from "#src/components/admin-dates.ts";
import {
  ConfirmDeleteButton,
  optionalText,
  splitTags,
  useUnsavedChanges,
} from "#src/components/admin-form-parts.tsx";
import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { contentPath } from "#src/components/content-path.ts";
import { ImageUploader } from "#src/components/image-uploader.tsx";
import { PostAuthorField } from "#src/components/post-author-field.tsx";
import type { AuthorOption } from "#src/components/post-author-field.tsx";
import { api } from "#src/lib/api.ts";

const MarkdownEditor = dynamic(
  async () => {
    const imported = await import("#src/components/markdown-editor.tsx");

    return imported.MarkdownEditor;
  },
  {
    loading: () => (
      <p className="text-muted-foreground p-4 text-sm">正在加载编辑器…</p>
    ),
    ssr: false,
  }
);

/** A post as the editor needs it: the writable fields, drafts included. */
export interface EditablePost {
  authorIds: string[];
  bodyMd: string;
  categorySlug: string | null;
  coverKey: string | null;
  description: string | null;
  featured: boolean;
  id: number;
  publishedAt: Date | null;
  slug: string | null;
  slugOnly: boolean;
  status: "draft" | "published";
  tagSlugs: string[];
  title: string;
}

/** A category the post can be filed under, as the form lists it. */
export interface CategoryOption {
  name: string;
  slug: string;
}

interface PostForm {
  bodyMd: string;
  categorySlug: string;
  coverKey: string;
  description: string;
  featured: boolean;
  publishedAt: string;
  slug: string;
  slugOnly: boolean;
  tags: string;
  title: string;
}

const emptyForm: PostForm = {
  bodyMd: "",
  categorySlug: "",
  coverKey: "",
  description: "",
  featured: false,
  publishedAt: toDateInput(null),
  slug: "",
  slugOnly: false,
  tags: "",
  title: "",
};

const initialForm = (post: EditablePost | null): PostForm => {
  if (post === null) {
    return emptyForm;
  }

  return {
    bodyMd: post.bodyMd,
    categorySlug: post.categorySlug ?? "",
    coverKey: post.coverKey ?? "",
    description: post.description ?? "",
    featured: post.featured,
    publishedAt: toDateInput(post.publishedAt),
    slug: post.slug ?? "",
    slugOnly: post.slugOnly,
    tags: post.tagSlugs.join(", "),
    title: post.title,
  };
};

const toPayload = (form: PostForm) => ({
  bodyMd: form.bodyMd,
  categorySlug: optionalText(form.categorySlug),
  coverKey: optionalText(form.coverKey),
  description: optionalText(form.description),
  featured: form.featured,
  publishedAt: fromDateInput(form.publishedAt),
  slug: optionalText(form.slug),
  slugOnly: form.slugOnly,
  tagSlugs: splitTags(form.tags),
  title: form.title,
});

/** A failed mutation still carries the API's message, which is what the author needs to read. */
const messageOf = (error: Error | null): string | null =>
  error === null ? null : error.message;

const fieldClassName = `${fieldSurface} min-h-20 px-3 py-2 text-sm`;

/**
 * The writing form: title, slug, summary, filing (category and tags), cover, publish day and body.
 *
 * A new post is created on first save and the URL is replaced with its id, so the same form keeps
 * working for every later edit. Nothing here touches the database directly: every action is a
 * procedure, and the API re-checks the allowlist, the MDX guard and the taxonomy it resolves.
 */
export const PostEditor = ({
  authorOptions,
  canAssignAuthors,
  categories,
  post,
  userId,
}: {
  authorOptions: AuthorOption[];
  canAssignAuthors: boolean;
  categories: CategoryOption[];
  post: EditablePost | null;
  userId: string;
}) => {
  const router = useRouter();
  const [form, setForm] = useState<PostForm>(() => initialForm(post));

  const [authorIds, setAuthorIds] = useState<string[]>(
    () => post?.authorIds ?? [userId]
  );

  const patch = (changes: Partial<PostForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const create = useMutation(
    api.posts.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/posts/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.posts.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const unsaved = useUnsavedChanges(
    JSON.stringify({ authorIds, form }),
    create.isPending || update.isPending,
    update.isSuccess || create.isSuccess
  );

  const publish = useMutation(
    api.posts.publish.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const unpublish = useMutation(
    api.posts.unpublish.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.posts.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/posts");
      },
    })
  );

  /** Save keeps the stored status; a new post starts as a draft. */
  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const authors = canAssignAuthors ? { authorIds } : {};

    if (post === null) {
      create.mutate({ ...toPayload(form), ...authors });

      return;
    }

    update.mutate({ ...toPayload(form), ...authors, id: post.id });
  };

  const slug = optionalText(form.slug);

  const finalPath =
    post === null && slug === null
      ? "保存后按数字 id 生成"
      : contentPath("/blog", {
          id: post?.id ?? 0,
          slug,
          slugOnly: form.slugOnly,
        });

  const isPublished = (post?.status ?? "draft") === "published";

  const busy = [create, update, publish, unpublish, remove].some(
    (mutation) => mutation.isPending
  );

  const failure = [
    create.error,
    update.error,
    publish.error,
    unpublish.error,
    remove.error,
  ]
    .map((error) => messageOf(error))
    .find((message) => message !== null);

  let statusAction: ReactNode = null;

  if (post !== null && isPublished) {
    statusAction = (
      <Button
        disabled={busy}
        onClick={() => {
          unpublish.mutate({ id: post.id });
        }}
        type="button"
        variant="outline"
      >
        取消发布
      </Button>
    );
  } else if (post !== null) {
    statusAction = (
      <Button
        disabled={busy}
        onClick={() => {
          publish.mutate({ id: post.id });
        }}
        type="button"
        variant="secondary"
      >
        发布
      </Button>
    );
  }

  return (
    <form className="grid min-w-0 grid-cols-1 gap-6" onSubmit={save}>
      <PostAuthorField
        authors={authorOptions}
        canAssign={canAssignAuthors}
        ids={authorIds}
        onChange={setAuthorIds}
        userId={userId}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="post-title">标题</Label>
          <Input
            id="post-title"
            onChange={(event) => {
              patch({ title: event.target.value });
            }}
            required
            value={form.title}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="post-slug">别名（可选）</Label>
          <Input
            aria-describedby="post-slug-hint"
            id="post-slug"
            onChange={(event) => {
              const { value } = event.target;

              patch(
                value.trim() === ""
                  ? { slug: value, slugOnly: false }
                  : { slug: value }
              );
            }}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="留空则使用数字 id"
            value={form.slug}
          />
          <p className="text-muted-foreground text-xs" id="post-slug-hint">
            留空时地址是 /blog/&lt;id&gt;；填写后优先使用别名。
          </p>
          <label
            className="flex items-center gap-2 text-sm"
            htmlFor="post-slug-only"
          >
            <input
              aria-describedby="post-slug-only-hint"
              checked={form.slugOnly}
              className={checkboxClass}
              disabled={slug === null}
              id="post-slug-only"
              onChange={(event) => {
                patch({ slugOnly: event.target.checked });
              }}
              type="checkbox"
            />
            仅别名可访问
          </label>
          <p className="text-muted-foreground text-xs" id="post-slug-only-hint">
            {slug === null
              ? "先填写别名，数字地址才会停止对外可见。"
              : "开启后只能通过别名访问，数字 id 返回 404。"}
          </p>
          <p className="text-muted-foreground text-xs">
            最终地址：<code className="text-foreground">{finalPath}</code>
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="post-category">分类</Label>
          <Input
            aria-describedby="post-category-hint"
            id="post-category"
            list="post-category-options"
            onChange={(event) => {
              patch({ categorySlug: event.target.value });
            }}
            placeholder="选一个，或输入新的分类 slug"
            value={form.categorySlug}
          />
          <datalist id="post-category-options">
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </datalist>
          <p className="text-muted-foreground text-xs" id="post-category-hint">
            留空表示不分分类；输入不存在的 slug 会新建该分类（名称与 slug
            相同）。
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="post-tags">标签</Label>
          <Input
            aria-describedby="post-tags-hint"
            id="post-tags"
            onChange={(event) => {
              patch({ tags: event.target.value });
            }}
            placeholder="react, 随笔"
            value={form.tags}
          />
          <p className="text-muted-foreground text-xs" id="post-tags-hint">
            用逗号分隔；不存在的标签会新建。标签页地址是
            /blog/taxonomy/tag/&lt;slug&gt;。
          </p>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="post-published-at">发布日期</Label>
          <Input
            aria-describedby="post-published-at-hint"
            id="post-published-at"
            onChange={(event) => {
              patch({ publishedAt: event.target.value });
            }}
            type="date"
            value={form.publishedAt}
          />
          <p
            className="text-muted-foreground text-xs"
            id="post-published-at-hint"
          >
            留空时首次发布会自动记为当天。
          </p>
        </div>

        <label
          className="mt-1 flex items-center gap-2 self-end text-sm"
          htmlFor="post-featured"
        >
          <input
            checked={form.featured}
            className={checkboxClass}
            id="post-featured"
            onChange={(event) => {
              patch({ featured: event.target.checked });
            }}
            type="checkbox"
          />
          精选
        </label>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="post-description">摘要</Label>
        <textarea
          className={fieldClassName}
          id="post-description"
          onChange={(event) => {
            patch({ description: event.target.value });
          }}
          value={form.description}
        />
      </div>

      <ImageUploader
        label="封面图"
        onChange={(key) => {
          patch({ coverKey: key });
        }}
        prefix="posts"
        scope={form.slug}
        value={form.coverKey}
      />

      <MarkdownEditor
        label="正文（Markdown / MDX）"
        onChange={(value) => {
          patch({ bodyMd: value });
        }}
        value={form.bodyMd}
      />

      {failure === null ? null : (
        <p
          className="border-destructive/40 bg-destructive/5 text-destructive rounded-md border px-3 py-2 text-sm"
          role="alert"
        >
          {failure}
        </p>
      )}

      <div className="border-border bg-background sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t py-3">
        <Button disabled={busy} type="submit">
          {post === null ? "创建草稿" : "保存"}
        </Button>

        {statusAction}

        {post === null ? null : (
          <Button
            nativeButton={false}
            render={
              <Link
                href={`/settings/admin/posts/${post.id}/preview`}
                rel="noopener"
                target="_blank"
              />
            }
            variant="outline"
          >
            预览
          </Button>
        )}

        <output aria-live="polite" className="text-muted-foreground text-xs">
          {unsaved ? "有未保存的更改" : ""}
        </output>

        {post === null ? null : (
          <ConfirmDeleteButton
            className="ml-auto"
            disabled={busy}
            label="删除"
            onConfirm={() => {
              remove.mutate({ id: post.id });
            }}
            variant="destructive"
          />
        )}
      </div>
    </form>
  );
};
