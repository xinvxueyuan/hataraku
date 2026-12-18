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
  useUnsavedChanges,
} from "#src/components/admin-form-parts.tsx";
import { fieldSurface } from "#src/components/admin-styles.ts";
import { api } from "#src/lib/api.ts";

const CATEGORY_SUGGESTIONS = [
  "backend",
  "database",
  "frontend",
  "devops",
  "design",
];

export interface EditableSkill {
  category: string;
  description: string | null;
  iconKey: string | null;
  id: string;
  level: number;
  levelLabel: string | null;
  name: string;
  slug: string;
  sortOrder: number;
}

interface SkillForm {
  category: string;
  description: string;
  iconKey: string;
  level: string;
  levelLabel: string;
  name: string;
  slug: string;
  sortOrder: string;
}

const EMPTY_FORM: SkillForm = {
  category: "general",
  description: "",
  iconKey: "",
  level: "0",
  levelLabel: "",
  name: "",
  slug: "",
  sortOrder: "0",
};

const initialForm = (skill: EditableSkill | null): SkillForm => {
  if (skill === null) {
    return EMPTY_FORM;
  }

  return {
    category: skill.category,
    description: skill.description ?? "",
    iconKey: skill.iconKey ?? "",
    level: String(skill.level),
    levelLabel: skill.levelLabel ?? "",
    name: skill.name,
    slug: skill.slug,
    sortOrder: String(skill.sortOrder),
  };
};

const toPayload = (form: SkillForm) => ({
  category: form.category,
  description: optionalText(form.description),
  iconKey: optionalText(form.iconKey),
  level: Number(form.level),
  levelLabel: optionalText(form.levelLabel),
  name: form.name,
  slug: form.slug,
  sortOrder: Number(form.sortOrder),
});

/** The skill form: one row in a category on the skills shelf. */
export const SkillEditor = ({ skill }: { skill: EditableSkill | null }) => {
  const router = useRouter();
  const [form, setForm] = useState<SkillForm>(() => initialForm(skill));

  const patch = (changes: Partial<SkillForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const create = useMutation(
    api.content.skills.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/skills/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.content.skills.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.content.skills.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/skills");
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

    if (skill === null) {
      create.mutate(toPayload(form));

      return;
    }

    update.mutate({ ...toPayload(form), id: skill.id });
  };

  return (
    <form className="grid gap-5" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="skill-name">名称</Label>
          <Input
            id="skill-name"
            onChange={(event) => {
              patch({ name: event.target.value });
            }}
            required
            value={form.name}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="skill-slug">Slug</Label>
          <Input
            id="skill-slug"
            onChange={(event) => {
              patch({ slug: event.target.value });
            }}
            placeholder="留空按名称生成"
            value={form.slug}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="skill-category">分类</Label>
          <Input
            id="skill-category"
            list="skill-category-suggestions"
            onChange={(event) => {
              patch({ category: event.target.value });
            }}
            required
            value={form.category}
          />
          <datalist id="skill-category-suggestions">
            {CATEGORY_SUGGESTIONS.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </datalist>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="skill-sort-order">排序权重</Label>
          <Input
            id="skill-sort-order"
            min={0}
            onChange={(event) => {
              patch({ sortOrder: event.target.value });
            }}
            type="number"
            value={form.sortOrder}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="skill-level">熟练度</Label>
          <Input
            id="skill-level"
            max={100}
            min={0}
            onChange={(event) => {
              patch({ level: event.target.value });
            }}
            type="number"
            value={form.level}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="skill-level-label">熟练度说明</Label>
          <Input
            id="skill-level-label"
            onChange={(event) => {
              patch({ levelLabel: event.target.value });
            }}
            placeholder="熟练 / 5 年"
            value={form.levelLabel}
          />
        </div>

        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="skill-icon">图标 key</Label>
          <Input
            id="skill-icon"
            onChange={(event) => {
              patch({ iconKey: event.target.value });
            }}
            placeholder="icons/typescript"
            value={form.iconKey}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="skill-description">简介</Label>
        <textarea
          className={`${fieldSurface} min-h-20 px-3 py-2 text-sm`}
          id="skill-description"
          onChange={(event) => {
            patch({ description: event.target.value });
          }}
          value={form.description}
        />
      </div>

      <FormFailure
        message={firstFailure([create.error, update.error, remove.error])}
      />

      <FormActions
        dirty={unsaved}
        deleteLabel={skill === null ? undefined : "删除"}
        isCreating={create.isPending}
        isDeleting={remove.isPending}
        isSaving={update.isPending}
        onDelete={
          skill === null
            ? undefined
            : () => {
                remove.mutate({ id: skill.id });
              }
        }
        submitLabel={skill === null ? "创建" : "保存"}
      />
    </form>
  );
};
