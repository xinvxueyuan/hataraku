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
import { api } from "#src/lib/api.ts";

const CATEGORY_SUGGESTIONS = [
  "dev",
  "design",
  "devtools",
  "editor",
  "terminal",
  "writing",
];

export interface EditableTool {
  category: string;
  description: string | null;
  featured: boolean;
  id: string;
  link: string | null;
  name: string;
  published: boolean;
  slug: string;
  sortOrder: number;
  tags: string[];
}

interface ToolForm {
  category: string;
  description: string;
  featured: boolean;
  link: string;
  name: string;
  published: boolean;
  slug: string;
  sortOrder: string;
  tags: string;
}

const EMPTY_FORM: ToolForm = {
  category: "dev",
  description: "",
  featured: false,
  link: "",
  name: "",
  published: true,
  slug: "",
  sortOrder: "0",
  tags: "",
};

const initialForm = (tool: EditableTool | null): ToolForm => {
  if (tool === null) {
    return EMPTY_FORM;
  }

  return {
    category: tool.category,
    description: tool.description ?? "",
    featured: tool.featured,
    link: tool.link ?? "",
    name: tool.name,
    published: tool.published,
    slug: tool.slug,
    sortOrder: String(tool.sortOrder),
    tags: tool.tags.join(", "),
  };
};

const toPayload = (form: ToolForm) => ({
  category: form.category,
  description: optionalText(form.description),
  featured: form.featured,
  link: optionalText(form.link),
  name: form.name,
  published: form.published,
  slug: form.slug,
  sortOrder: Number(form.sortOrder),
  tags: splitTags(form.tags),
});

/** The tool form: one item on the toolbox shelf. */
export const ToolEditor = ({ tool }: { tool: EditableTool | null }) => {
  const router = useRouter();
  const [form, setForm] = useState<ToolForm>(() => initialForm(tool));

  const patch = (changes: Partial<ToolForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const create = useMutation(
    api.content.tools.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/tools/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.content.tools.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.content.tools.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/tools");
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

    if (tool === null) {
      create.mutate(toPayload(form));

      return;
    }

    update.mutate({ ...toPayload(form), id: tool.id });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="tool-name">名称</Label>
          <Input
            id="tool-name"
            onChange={(event) => {
              patch({ name: event.target.value });
            }}
            required
            value={form.name}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="tool-slug">Slug</Label>
          <Input
            id="tool-slug"
            onChange={(event) => {
              patch({ slug: event.target.value });
            }}
            placeholder="留空按名称生成"
            value={form.slug}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="tool-category">分类</Label>
          <Input
            id="tool-category"
            list="tool-category-suggestions"
            onChange={(event) => {
              patch({ category: event.target.value });
            }}
            required
            value={form.category}
          />
          <datalist id="tool-category-suggestions">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </datalist>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="tool-sort-order">排序权重</Label>
          <Input
            id="tool-sort-order"
            min={0}
            onChange={(event) => {
              patch({ sortOrder: event.target.value });
            }}
            type="number"
            value={form.sortOrder}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="tool-link">链接</Label>
          <Input
            id="tool-link"
            onChange={(event) => {
              patch({ link: event.target.value });
            }}
            placeholder="https://…"
            type="url"
            value={form.link}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="tool-tags">标签</Label>
          <Input
            id="tool-tags"
            onChange={(event) => {
              patch({ tags: event.target.value });
            }}
            placeholder="cli, editor"
            value={form.tags}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="tool-description">简介</Label>
        <textarea
          className={`${fieldSurface} min-h-20 px-3 py-2 text-sm`}
          id="tool-description"
          onChange={(event) => {
            patch({ description: event.target.value });
          }}
          value={form.description}
        />
      </div>

      <div className="flex flex-wrap items-center gap-5">
        <label
          className="flex items-center gap-2 text-sm"
          htmlFor="tool-published"
        >
          <input
            checked={form.published}
            className={checkboxClass}
            id="tool-published"
            onChange={(event) => {
              patch({ published: event.target.checked });
            }}
            type="checkbox"
          />
          前台可见
        </label>

        <label
          className="flex items-center gap-2 text-sm"
          htmlFor="tool-featured"
        >
          <input
            checked={form.featured}
            className={checkboxClass}
            id="tool-featured"
            onChange={(event) => {
              patch({ featured: event.target.checked });
            }}
            type="checkbox"
          />
          精选
        </label>
      </div>

      <FormFailure
        message={firstFailure([create.error, update.error, remove.error])}
      />

      <FormActions
        dirty={unsaved}
        deleteLabel={tool === null ? undefined : "删除"}
        isCreating={create.isPending}
        isDeleting={remove.isPending}
        isSaving={update.isPending}
        onDelete={
          tool === null
            ? undefined
            : () => {
                remove.mutate({ id: tool.id });
              }
        }
        submitLabel={tool === null ? "创建" : "保存"}
      />
    </form>
  );
};
