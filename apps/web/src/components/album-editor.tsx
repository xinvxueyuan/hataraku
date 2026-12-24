"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SubmitEvent } from "react";

import { Button } from "@hataraku/ui/components/button";
import { Input } from "@hataraku/ui/components/input";
import { Label } from "@hataraku/ui/components/label";
import { ArrowDown, ArrowUp, Trash2 } from "@hataraku/ui/icons";

import { fromDateInput, toDateInput } from "#src/components/admin-dates.ts";
import {
  ConfirmDeleteButton,
  FormActions,
  FormFailure,
  firstFailure,
  optionalText,
  splitTags,
  useUnsavedChanges,
  useUnloadGuard,
} from "#src/components/admin-form-parts.tsx";
import { checkboxClass, fieldSurface } from "#src/components/admin-styles.ts";
import { ImageUploader } from "#src/components/image-uploader.tsx";
import { MediaImage } from "#src/components/media-image.tsx";
import { api } from "#src/lib/api.ts";

interface EditableAlbumPhoto {
  description: string | null;
  height: number | null;
  id: string;
  imageKey: string;
  sortOrder: number;
  takenAt: Date | null;
  thumbKey: string | null;
  title: string | null;
  width: number | null;
}

/** The writable fields of one album and its photos; the server owns the rest. */
export interface EditableAlbum {
  coverKey: string | null;
  date: string | null;
  description: string | null;
  id: number;
  photos: EditableAlbumPhoto[];
  published: boolean;
  slug: string | null;
  sortOrder: number;
  tags: string[];
  title: string;
}

interface AlbumForm {
  coverKey: string;
  date: string;
  description: string;
  published: boolean;
  slug: string;
  sortOrder: string;
  tags: string;
  title: string;
}

const EMPTY_FORM: AlbumForm = {
  coverKey: "",
  date: "",
  description: "",
  published: true,
  slug: "",
  sortOrder: "0",
  tags: "",
  title: "",
};

const initialForm = (album: EditableAlbum | null): AlbumForm => {
  if (album === null) {
    return EMPTY_FORM;
  }

  return {
    coverKey: album.coverKey ?? "",
    date: album.date ?? "",
    description: album.description ?? "",
    published: album.published,
    slug: album.slug ?? "",
    sortOrder: String(album.sortOrder),
    tags: album.tags.join(", "),
    title: album.title,
  };
};

const toPayload = (form: AlbumForm) => ({
  coverKey: optionalText(form.coverKey),
  date: fromDateInput(form.date),
  description: optionalText(form.description),
  published: form.published,
  slug: form.slug,
  sortOrder: Number(form.sortOrder),
  tags: splitTags(form.tags),
  title: form.title,
});

const PhotoCard = ({
  index,
  onMove,
  photo,
  total,
}: {
  index: number;
  onMove: (from: number, to: number) => void;
  photo: EditableAlbumPhoto;
  total: number;
}) => {
  const router = useRouter();
  const [title, setTitle] = useState(photo.title ?? "");
  const [description, setDescription] = useState(photo.description ?? "");
  const [takenAt, setTakenAt] = useState(toDateInput(photo.takenAt));

  const previousServer = useRef({
    description: photo.description ?? "",
    takenAt: toDateInput(photo.takenAt),
    title: photo.title ?? "",
  });

  useEffect(() => {
    const previous = previousServer.current;

    const next = {
      description: photo.description ?? "",
      takenAt: toDateInput(photo.takenAt),
      title: photo.title ?? "",
    };

    setTitle((current) => (current === previous.title ? next.title : current));
    setDescription((current) =>
      current === previous.description ? next.description : current
    );
    setTakenAt((current) =>
      current === previous.takenAt ? next.takenAt : current
    );
    previousServer.current = next;
  }, [photo.description, photo.takenAt, photo.title]);

  const update = useMutation(
    api.media.albums.photos.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const remove = useMutation(
    api.media.albums.photos.remove.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  // A background refresh can rewrite fields this card never touched, and the effect above adopts
  // them. Comparing the normalized draft with the stored row, rather than a frozen save baseline,
  // keeps those refreshes from reading as edits.
  const unsaved =
    optionalText(title) !== optionalText(photo.title ?? "") ||
    optionalText(description) !== optionalText(photo.description ?? "") ||
    takenAt !== toDateInput(photo.takenAt);

  useUnloadGuard(unsaved);

  const busy = update.isPending || remove.isPending;

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    update.mutate({
      description: optionalText(description),
      id: photo.id,
      takenAt: fromDateInput(takenAt),
      title: optionalText(title),
    });
  };

  return (
    <li className="surface-panel flex flex-col overflow-hidden">
      <div className="bg-muted relative aspect-[4/3]">
        <MediaImage
          alt={photo.title ?? "相册照片"}
          assetKey={photo.thumbKey ?? photo.imageKey}
          className="object-cover"
          fill
          sizes="(min-width: 1280px) 22rem, (min-width: 640px) 45vw, 100vw"
        />
        <span className="bg-card/90 text-foreground border-border absolute top-2 left-2 rounded-full border px-2 py-0.5 text-xs">
          {index + 1} / {total}
        </span>
      </div>

      <form className="grid gap-3 p-3" onSubmit={save}>
        <div className="grid gap-2">
          <Label htmlFor={`photo-${photo.id}-title`}>标题</Label>
          <Input
            id={`photo-${photo.id}-title`}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
            value={title}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`photo-${photo.id}-description`}>说明</Label>
          <textarea
            className={`${fieldSurface} min-h-16 px-3 py-2 text-sm`}
            id={`photo-${photo.id}-description`}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
            value={description}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor={`photo-${photo.id}-taken`}>拍摄日期</Label>
          <Input
            id={`photo-${photo.id}-taken`}
            onChange={(event) => {
              setTakenAt(event.target.value);
            }}
            type="date"
            value={takenAt}
          />
        </div>

        <FormFailure message={firstFailure([update.error, remove.error])} />

        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy} size="sm" type="submit">
            保存照片
          </Button>

          <output aria-live="polite" className="text-muted-foreground text-xs">
            {unsaved ? "有未保存的更改" : ""}
          </output>

          <Button
            aria-label="上移照片"
            disabled={busy || index === 0}
            onClick={() => {
              onMove(index, index - 1);
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            <ArrowUp aria-hidden="true" className="size-4" />
          </Button>

          <Button
            aria-label="下移照片"
            disabled={busy || index === total - 1}
            onClick={() => {
              onMove(index, index + 1);
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            <ArrowDown aria-hidden="true" className="size-4" />
          </Button>

          <ConfirmDeleteButton
            ariaLabel={`删除照片：${photo.title ?? "未命名"}`}
            className="ml-auto"
            confirmSize="sm"
            disabled={busy}
            icon={<Trash2 aria-hidden="true" className="size-4" />}
            onConfirm={() => {
              remove.mutate({ id: photo.id });
            }}
            size="icon-sm"
          />
        </div>
      </form>
    </li>
  );
};

const PhotoManager = ({ album }: { album: EditableAlbum }) => {
  const router = useRouter();

  const [pending, setPending] = useState<{
    height: number | null;
    key: string;
    width: number | null;
  } | null>(null);

  const create = useMutation(
    api.media.albums.photos.create.mutationOptions({
      onSuccess: () => {
        setPending(null);
        router.refresh();
      },
    })
  );

  const reorder = useMutation(
    api.media.albums.photos.reorder.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const move = (from: number, to: number) => {
    const next = [...album.photos];
    const [photo] = next.splice(from, 1);

    if (photo === undefined) {
      return;
    }

    next.splice(to, 0, photo);
    reorder.mutate({
      albumId: album.id,
      photoIds: next.map((row) => row.id),
    });
  };

  return (
    <section className="grid gap-4" data-slot="album-photo-manager">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="section-title font-heading text-foreground text-2xl font-bold tracking-tight">
            照片
          </h2>
          <p className="text-muted-foreground text-sm">
            共 {album.photos.length} 张，按列表顺序显示在相册里。
          </p>
        </div>
      </div>

      <div className="surface-panel grid gap-4 p-4">
        <ImageUploader
          label="添加照片"
          onChange={(key, size) => {
            setPending(
              key === ""
                ? null
                : {
                    height: size?.height ?? null,
                    key,
                    width: size?.width ?? null,
                  }
            );
          }}
          prefix="albums"
          scope={album.slug ?? String(album.id)}
          value={pending?.key ?? ""}
        />

        <FormFailure message={firstFailure([create.error, reorder.error])} />

        <div>
          <Button
            disabled={pending === null || create.isPending}
            onClick={() => {
              if (pending === null) {
                return;
              }

              create.mutate({
                albumId: album.id,
                height: pending.height,
                imageKey: pending.key,
                sortOrder: album.photos.length,
                width: pending.width,
              });
            }}
            type="button"
          >
            {create.isPending ? "添加中…" : "加入相册"}
          </Button>
        </div>
      </div>

      {album.photos.length === 0 ? (
        <p className="text-muted-foreground border-border rounded-xl border border-dashed p-6 text-sm">
          还没有照片。上传一张，它会立刻出现在这里，也会成为相册封面（如果没有单独设置）。
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {album.photos.map((photo, index) => (
            <PhotoCard
              index={index}
              key={photo.id}
              onMove={move}
              photo={photo}
              total={album.photos.length}
            />
          ))}
        </ul>
      )}
    </section>
  );
};

/**
 * The album form: identity, date, visibility and cover; then the photo manager once the album has
 * an id. A new album opens with the metadata form only, because photos need a row to belong to.
 */
export const AlbumEditor = ({ album }: { album: EditableAlbum | null }) => {
  const router = useRouter();
  const [form, setForm] = useState<AlbumForm>(() => initialForm(album));

  const patch = (changes: Partial<AlbumForm>) => {
    setForm((previous) => ({ ...previous, ...changes }));
  };

  const create = useMutation(
    api.media.albums.create.mutationOptions({
      onSuccess: (created) => {
        router.replace(`/settings/admin/albums/${created.id}`);
      },
    })
  );

  const update = useMutation(
    api.media.albums.update.mutationOptions({
      onSuccess: () => {
        router.refresh();
      },
    })
  );

  const unsaved = useUnsavedChanges(
    JSON.stringify(form),
    create.isPending || update.isPending,
    update.isSuccess || create.isSuccess
  );

  const remove = useMutation(
    api.media.albums.remove.mutationOptions({
      onSuccess: () => {
        router.push("/settings/admin/albums");
      },
    })
  );

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (album === null) {
      create.mutate(toPayload(form));

      return;
    }

    update.mutate({ ...toPayload(form), id: album.id });
  };

  return (
    <div className="grid gap-8">
      <form className="grid gap-5" onSubmit={save}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="album-title">名称</Label>
            <Input
              id="album-title"
              onChange={(event) => {
                patch({ title: event.target.value });
              }}
              required
              value={form.title}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="album-slug">Slug</Label>
            <Input
              id="album-slug"
              onChange={(event) => {
                patch({ slug: event.target.value });
              }}
              placeholder="留空按名称生成"
              value={form.slug}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="album-date">拍摄日期</Label>
            <Input
              id="album-date"
              onChange={(event) => {
                patch({ date: event.target.value });
              }}
              type="date"
              value={form.date}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="album-sort-order">排序权重</Label>
            <Input
              id="album-sort-order"
              min={0}
              onChange={(event) => {
                patch({ sortOrder: event.target.value });
              }}
              type="number"
              value={form.sortOrder}
            />
          </div>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="album-description">简介</Label>
          <textarea
            className={`${fieldSurface} min-h-20 px-3 py-2 text-sm`}
            id="album-description"
            onChange={(event) => {
              patch({ description: event.target.value });
            }}
            value={form.description}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="album-tags">标签</Label>
          <Input
            id="album-tags"
            onChange={(event) => {
              patch({ tags: event.target.value });
            }}
            placeholder="travel, film"
            value={form.tags}
          />
        </div>

        <label
          className="flex items-center gap-2 text-sm"
          htmlFor="album-published"
        >
          <input
            checked={form.published}
            className={checkboxClass}
            id="album-published"
            onChange={(event) => {
              patch({ published: event.target.checked });
            }}
            type="checkbox"
          />
          前台可见
        </label>

        <ImageUploader
          label="封面图"
          onChange={(key) => {
            patch({ coverKey: key });
          }}
          prefix="albums"
          scope={form.slug === "" ? "new" : form.slug}
          value={form.coverKey}
        />

        <FormFailure
          message={firstFailure([create.error, update.error, remove.error])}
        />

        <FormActions
          dirty={unsaved}
          deleteLabel={album === null ? undefined : "删除相册"}
          isCreating={create.isPending}
          isDeleting={remove.isPending}
          isSaving={update.isPending}
          onDelete={
            album === null
              ? undefined
              : () => {
                  remove.mutate({ id: album.id });
                }
          }
          submitLabel={album === null ? "创建" : "保存"}
        />
      </form>

      {album === null ? (
        <p className="text-muted-foreground border-border rounded-xl border border-dashed p-6 text-sm">
          先保存相册信息，再回来添加照片。
        </p>
      ) : (
        <PhotoManager album={album} />
      )}
    </div>
  );
};
