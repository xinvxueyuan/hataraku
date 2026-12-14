"use client";

import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import Link from "next/link";

import { Button } from "@hataraku/ui/components/button";
import { Card } from "@hataraku/ui/components/card";
import { Images } from "@hataraku/ui/icons";

import {
  ConfirmDeleteButton,
  firstFailure,
  FormFailure,
} from "#src/components/admin-form-parts.tsx";
import { MediaImage } from "#src/components/media-image.tsx";
import { api } from "#src/lib/api.ts";

type AlbumsListInput = NonNullable<
  Parameters<typeof api.media.albums.adminList.queryKey>[0]
>["input"];

/**
 * One page of albums, drafts included. Publishing and deleting happen here; everything else lives
 * on the album's own page, beside its photo manager.
 */
export const AlbumList = ({
  filtered,
  input,
}: {
  filtered: boolean;
  input: AlbumsListInput;
}) => {
  const queryClient = useQueryClient();

  const { data } = useSuspenseQuery(
    api.media.albums.adminList.queryOptions({ input })
  );

  const invalidate = {
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: api.media.key() });
    },
  };

  const update = useMutation(
    api.media.albums.update.mutationOptions(invalidate)
  );

  const remove = useMutation(
    api.media.albums.remove.mutationOptions(invalidate)
  );

  const failure = firstFailure([update.error, remove.error]);

  if (data.items.length === 0) {
    return (
      <Card>
        <p className="text-muted-foreground px-4 py-8 text-center text-sm">
          {filtered
            ? "没有匹配的相册。换个关键词或清掉筛选再看看。"
            : "还没有相册。先建一本，再往里放照片。"}
        </p>
      </Card>
    );
  }

  return (
    <Card>
      <FormFailure className="mx-4" message={failure} />
      <ul className="divide-y" data-slot="admin-album-list">
        {data.items.map((album) => (
          <li
            className="flex flex-wrap items-center gap-3 px-4 py-3"
            key={album.id}
          >
            <div className="bg-muted relative hidden h-12 w-20 shrink-0 overflow-hidden rounded-md border sm:block">
              {album.coverKey === null ? (
                <span className="text-muted-foreground flex h-full items-center justify-center">
                  <Images aria-hidden="true" className="size-4" />
                </span>
              ) : (
                <MediaImage
                  alt=""
                  assetKey={album.coverKey}
                  className="object-cover"
                  fill
                  sizes="80px"
                />
              )}
            </div>

            <div className="grid min-w-0 flex-1 gap-0.5">
              <Link
                className="truncate font-medium hover:underline"
                href={`/settings/admin/albums/${album.id}`}
              >
                {album.title}
              </Link>
              <span className="text-muted-foreground truncate text-xs">
                {album.date ?? "未定日期"} · /albums/
                {album.slug ?? album.id}
              </span>
            </div>

            <span
              className={
                album.published
                  ? "bg-success/15 text-success rounded-full px-2 py-0.5 text-xs font-medium"
                  : "bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium"
              }
            >
              {album.published ? "已发布" : "草稿"}
            </span>

            <Button
              aria-label={`${album.published ? "撤下" : "发布"}相册：${album.title}`}
              onClick={() => {
                update.mutate({
                  id: album.id,
                  published: !album.published,
                });
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {album.published ? "撤下" : "发布"}
            </Button>

            <ConfirmDeleteButton
              ariaLabel={`删除相册：${album.title}`}
              disabled={remove.isPending}
              onConfirm={() => {
                remove.mutate({ id: album.id });
              }}
              size="sm"
            />
          </li>
        ))}
      </ul>
    </Card>
  );
};
