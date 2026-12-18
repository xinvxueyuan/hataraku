"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SubmitEvent } from "react";

import { Input } from "@hataraku/ui/components/input";
import { Label } from "@hataraku/ui/components/label";

import { fromDateInput } from "#src/components/admin-dates.ts";
import {
  FormActions,
  FormFailure,
  firstFailure,
  optionalText,
  useUnsavedChanges,
} from "#src/components/admin-form-parts.tsx";
import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { api } from "#src/lib/api.ts";

const CATEGORY_SUGGESTIONS = [
  { label: "里程碑", value: "milestone" },
  { label: "生活", value: "life" },
  { label: "项目", value: "project" },
  { label: "写作", value: "writing" },
] as const;

export interface EditableTimelineEntry {
  category: string;
  date: string | null;
  description: string | null;
  highlight: boolean;
  id: string;
  link: string | null;
  published: boolean;
  slug: string;
  sortOrder: number;
  title: string;
}

interface TimelineForm {
  category: string;
  date: string;
  description: string;
  highlight: boolean;
  link: string;
  published: boolean;
  slug: string;
  sortOrder: string;
  title: string;
}

const EMPTY_FORM: TimelineForm = {
  category: "milestone",
  date: "",
  description: "",
  highlight: false,
  link: "",
  published: true,
  slug: "",
  sortOrder: "0",
  title: "",
};

const initialForm = (entry: EditableTimelineEntry | null): TimelineForm => {
  if (entry === null) {
    return EMPTY_FORM;
  }

  return {
    category: entry.category,
    date: entry.date ?? "",
    description: entry.description ?? "",
    highlight: entry.highlight,
    link: entry.link ?? "",
    published: entry.published,
    slug: entry.slug,
    sortOrder: String(entry.sortOrder),
    title: entry.title,
  };
};

const toPayload = (form: TimelineForm) => ({
  category: form.category,
  date: fromDateInput(form.date),
  description: optionalText(form.description),
  highlight: form.highlight,
  link: optionalText(form.link),
  published: form.published,
  slug: form.slug,
  sortOrder: Number(form.sortOrder),
  title: form.title,
});

/** The timeline form: the narrative milestones shown on the About page. */
export const TimelineEditor = ({
  entry,
}: {
  entry: EditableTimelineEntry | null;
}) => {
  const router = useRouter();
  const [form, setForm] = useState<TimelineForm>(() => initialForm(entry));

  const patch = (changes: Partial<TimelineForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const create = useMutation(
    api.media.timeline.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/timeline/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.media.timeline.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.media.timeline.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/timeline");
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

    if (entry === null) {
      create.mutate(toPayload(form));

      return;
    }

    update.mutate({ ...toPayload(form), id: entry.id });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="timeline-title">标题</Label>
          <Input
            id="timeline-title"
            onChange={(event) => {
              patch({ title: event.target.value });
            }}
            required
            value={form.title}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="timeline-slug">Slug</Label>
          <Input
            id="timeline-slug"
            onChange={(event) => {
              patch({ slug: event.target.value });
            }}
            placeholder="留空按标题生成"
            value={form.slug}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="timeline-date">日期</Label>
          <Input
            id="timeline-date"
            onChange={(event) => {
              patch({ date: event.target.value });
            }}
            type="date"
            value={form.date}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="timeline-category">分类</Label>
          <Input
            id="timeline-category"
            list="timeline-category-suggestions"
            onChange={(event) => {
              patch({ category: event.target.value });
            }}
            required
            value={form.category}
          />
          <datalist id="timeline-category-suggestions">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </datalist>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="timeline-sort-order">排序权重</Label>
          <Input
            id="timeline-sort-order"
            min={0}
            onChange={(event) => {
              patch({ sortOrder: event.target.value });
            }}
            type="number"
            value={form.sortOrder}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="timeline-link">链接</Label>
          <Input
            id="timeline-link"
            onChange={(event) => {
              patch({ link: event.target.value });
            }}
            placeholder="https://…"
            type="url"
            value={form.link}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="timeline-description">说明</Label>
        <textarea
          className={`${fieldSurface} min-h-20 px-3 py-2 text-sm`}
          id="timeline-description"
          onChange={(event) => {
            patch({ description: event.target.value });
          }}
          value={form.description}
        />
      </div>

      <div className="flex flex-wrap items-center gap-5">
        <label
          className="flex items-center gap-2 text-sm"
          htmlFor="timeline-published"
        >
          <input
            checked={form.published}
            className={checkboxClass}
            id="timeline-published"
            onChange={(event) => {
              patch({ published: event.target.checked });
            }}
            type="checkbox"
          />
          前台可见
        </label>

        <label
          className="flex items-center gap-2 text-sm"
          htmlFor="timeline-highlight"
        >
          <input
            checked={form.highlight}
            className={checkboxClass}
            id="timeline-highlight"
            onChange={(event) => {
              patch({ highlight: event.target.checked });
            }}
            type="checkbox"
          />
          里程碑
        </label>
      </div>

      <FormFailure
        message={firstFailure([create.error, update.error, remove.error])}
      />

      <FormActions
        dirty={unsaved}
        deleteLabel={entry === null ? undefined : "删除"}
        isCreating={create.isPending}
        isDeleting={remove.isPending}
        isSaving={update.isPending}
        onDelete={
          entry === null
            ? undefined
            : () => {
                remove.mutate({ id: entry.id });
              }
        }
        submitLabel={entry === null ? "创建" : "保存"}
      />
    </form>
  );
};
