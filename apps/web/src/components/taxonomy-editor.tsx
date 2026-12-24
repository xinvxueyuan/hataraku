"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { SubmitEvent } from "react";
import { z } from "zod";

import { ConfirmDeleteButton } from "#src/components/admin-form-parts.tsx";
import { fieldSurface } from "#src/components/admin-styles.ts";
import { client } from "#src/lib/api.ts";

type Kind = "category" | "tag";

interface Entry {
  description: string | null;
  id: string;
  name: string;
  slug: string;
}

const readField = (form: FormData, name: string) =>
  z.string().parse(form.get(name));

export const TaxonomyEditor = ({
  kind,
  entry,
}: {
  kind: Kind;
  entry: Entry | null;
}) => {
  const router = useRouter();

  const save = useMutation({
    mutationFn: async (input: Parameters<typeof client.taxonomy.save>[0]) =>
      await client.taxonomy.save(input),
    onSuccess: () => {
      router.refresh();
    },
  });

  const remove = useMutation({
    mutationFn: async (input: Parameters<typeof client.taxonomy.remove>[0]) =>
      await client.taxonomy.remove(input),
    onSuccess: () => {
      router.refresh();
    },
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = readField(form, "description").trim();
    save.mutate({
      description: description === "" ? null : description,
      id: entry?.id,
      kind,
      name: readField(form, "name"),
      slug: entry?.slug ?? readField(form, "slug"),
    });
  };

  return (
    <form className="content-row grid gap-3 py-4" onSubmit={submit}>
      <label className="grid gap-1 text-sm">
        名称
        <input
          className={fieldSurface}
          defaultValue={entry?.name ?? ""}
          name="name"
          required
        />
      </label>
      <label className="grid gap-1 text-sm">
        地址标识
        <input
          className={fieldSurface}
          defaultValue={entry?.slug ?? ""}
          disabled={entry !== null}
          name="slug"
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          required
        />
      </label>
      <label className="grid gap-1 text-sm">
        说明
        <input
          className={fieldSurface}
          defaultValue={entry?.description ?? ""}
          name="description"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          className="action-button min-h-11 px-4"
          disabled={save.isPending || remove.isPending}
          type="submit"
        >
          保存
        </button>
        {entry === null ? null : (
          <ConfirmDeleteButton
            disabled={save.isPending || remove.isPending}
            onConfirm={() => {
              remove.mutate({ id: entry.id, kind });
            }}
          />
        )}
      </div>
      {save.error === null && remove.error === null ? null : (
        <p role="alert" className="text-destructive">
          {save.error?.message ?? remove.error?.message}
        </p>
      )}
    </form>
  );
};
