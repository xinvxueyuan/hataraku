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
  splitLines,
  splitTags,
  useUnsavedChanges,
} from "#src/components/admin-form-parts.tsx";
import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { ImageUploader } from "#src/components/image-uploader.tsx";
import { api } from "#src/lib/api.ts";

export interface EditableDiaryEntry {
  content: string;
  date: string | null;
  id: string;
  imageKeys: string[];
  location: string | null;
  mood: string | null;
  published: boolean;
  slug: string;
  tags: string[];
  title: string | null;
  weather: string | null;
}

interface DiaryForm {
  content: string;
  date: string;
  imageKeys: string;
  location: string;
  mood: string;
  published: boolean;
  slug: string;
  tags: string;
  title: string;
  weather: string;
}

const EMPTY_FORM: DiaryForm = {
  content: "",
  date: "",
  imageKeys: "",
  location: "",
  mood: "",
  published: true,
  slug: "",
  tags: "",
  title: "",
  weather: "",
};

const initialForm = (entry: EditableDiaryEntry | null): DiaryForm => {
  if (entry === null) {
    return EMPTY_FORM;
  }

  return {
    content: entry.content,
    date: entry.date ?? "",
    imageKeys: entry.imageKeys.join("\n"),
    location: entry.location ?? "",
    mood: entry.mood ?? "",
    published: entry.published,
    slug: entry.slug,
    tags: entry.tags.join(", "),
    title: entry.title ?? "",
    weather: entry.weather ?? "",
  };
};

const toPayload = (form: DiaryForm) => ({
  content: form.content,
  date: form.date === "" ? null : form.date,
  imageKeys: splitLines(form.imageKeys),
  location: optionalText(form.location),
  mood: optionalText(form.mood),
  published: form.published,
  slug: form.slug,
  tags: splitTags(form.tags),
  title: optionalText(form.title),
  weather: optionalText(form.weather),
});

/** The diary form: one dated entry with its day's mood, weather and place. */
export const DiaryEditor = ({
  entry,
}: {
  entry: EditableDiaryEntry | null;
}) => {
  const router = useRouter();
  const [form, setForm] = useState<DiaryForm>(() => initialForm(entry));

  const patch = (changes: Partial<DiaryForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const appendImageKey = (key: string) => {
    if (key === "") {
      return;
    }

    setForm((previous) => {
      const keys = splitLines(previous.imageKeys);

      if (keys.includes(key)) {
        return previous;
      }

      return { ...previous, imageKeys: [...keys, key].join("\n") };
    });
  };

  const create = useMutation(
    api.media.diary.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/diary/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.media.diary.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.media.diary.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/diary");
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
          <Label htmlFor="diary-title">标题</Label>
          <Input
            id="diary-title"
            onChange={(event) => {
              patch({ title: event.target.value });
            }}
            value={form.title}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="diary-slug">Slug</Label>
          <Input
            id="diary-slug"
            onChange={(event) => {
              patch({ slug: event.target.value });
            }}
            placeholder="留空按标题或正文生成"
            value={form.slug}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="diary-date">日期</Label>
          <Input
            id="diary-date"
            onChange={(event) => {
              patch({ date: event.target.value });
            }}
            type="date"
            value={form.date}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="diary-mood">心情</Label>
          <Input
            id="diary-mood"
            onChange={(event) => {
              patch({ mood: event.target.value });
            }}
            placeholder="平静 / 开心 / 疲惫"
            value={form.mood}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="diary-weather">天气</Label>
          <Input
            id="diary-weather"
            onChange={(event) => {
              patch({ weather: event.target.value });
            }}
            placeholder="晴 / 雨 / 多云"
            value={form.weather}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="diary-location">地点</Label>
          <Input
            id="diary-location"
            onChange={(event) => {
              patch({ location: event.target.value });
            }}
            value={form.location}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="diary-content">正文</Label>
        <textarea
          className={`${fieldSurface} min-h-44 px-3 py-2 text-sm`}
          id="diary-content"
          onChange={(event) => {
            patch({ content: event.target.value });
          }}
          required
          value={form.content}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="diary-tags">标签</Label>
          <Input
            id="diary-tags"
            onChange={(event) => {
              patch({ tags: event.target.value });
            }}
            placeholder="life, design"
            value={form.tags}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="diary-images">图片 key</Label>
          <textarea
            className={`${fieldSurface} min-h-20 px-3 py-2 font-mono text-sm`}
            id="diary-images"
            onChange={(event) => {
              patch({ imageKeys: event.target.value });
            }}
            placeholder="每行一个对象 key"
            value={form.imageKeys}
          />
          <p className="text-muted-foreground text-xs">
            每行一个对象 key；也可以直接上传图片后继续编辑。
          </p>
          <ImageUploader
            label="上传图片"
            onChange={appendImageKey}
            prefix="diary"
            scope={form.slug}
            showKeyInput={false}
            value=""
          />
        </div>
      </div>

      <label
        className="flex items-center gap-2 text-sm"
        htmlFor="diary-published"
      >
        <input
          checked={form.published}
          className={checkboxClass}
          id="diary-published"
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
