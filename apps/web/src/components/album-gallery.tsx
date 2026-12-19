"use client";

import { useEffect, useRef, useState } from "react";

import { ArrowLeft, ArrowRight, X } from "@hataraku/ui/icons";

import { MediaImage } from "#src/components/media-image.tsx";

export interface GalleryPhoto {
  alt: string;
  description: string | null;
  full: string;
  height: number | null;
  id: string;
  takenAt: Date | null;
  thumb: string;
  title: string | null;
  width: number | null;
}

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

const focusRing =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

/**
 * The album grid and its modal viewer.
 *
 * The thumbnails stay a masonry gallery; opening one enters a native `<dialog>`, which supplies the
 * backdrop, focus trap and Escape handling. Arrow keys move between photos, and closing returns
 * focus to the thumbnail that opened the viewer.
 */
export const AlbumGallery = ({
  albumTitle,
  photos,
}: {
  albumTitle: string;
  photos: readonly GalleryPhoto[];
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog === null) {
      return;
    }

    if (active === null) {
      if (dialog.open) {
        dialog.close();
      }

      return;
    }

    if (!dialog.open) {
      dialog.showModal();
    }
  }, [active]);

  useEffect(() => {
    const previous = document.body.style.overflow;

    if (active !== null) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);

  const move = (delta: number) => {
    setActive((current) => {
      if (current === null) {
        return current;
      }

      return Math.min(photos.length - 1, Math.max(0, current + delta));
    });
  };

  const current = active === null ? null : (photos[active] ?? null);

  return (
    <>
      <ul className="columns-1 gap-6 sm:columns-2" data-slot="album-photos">
        {photos.map((photo, index) => (
          <li className="mb-6 break-inside-avoid" key={photo.id}>
            <figure className="flex flex-col gap-2">
              <button
                aria-label={`查看照片：${photo.alt}`}
                className={`${focusRing} group bg-muted border-border relative block w-full overflow-hidden rounded-xl border p-0 ${
                  photo.width === null || photo.height === null
                    ? "aspect-[4/3]"
                    : ""
                }`}
                onClick={(event) => {
                  triggerRef.current = event.currentTarget;
                  setActive(index);
                }}
                type="button"
              >
                <MediaImage
                  alt={photo.alt}
                  className="h-auto w-full transition-transform duration-300 motion-safe:group-hover:scale-[1.01] motion-reduce:transition-none"
                  height={photo.height}
                  preload={index < 2}
                  sizes="(min-width: 768px) 372px, (min-width: 640px) calc(50vw - 1.5rem), calc(100vw - 2rem)"
                  src={photo.thumb}
                  width={photo.width}
                />
              </button>
              {photo.title === null && photo.takenAt === null ? null : (
                <figcaption className="text-muted-foreground flex flex-wrap items-baseline gap-x-2 text-sm">
                  {photo.title === null ? null : <span>{photo.title}</span>}
                  {photo.takenAt === null ? null : (
                    <time
                      className="text-xs"
                      dateTime={photo.takenAt.toISOString()}
                    >
                      {dateFormatter.format(photo.takenAt)}
                    </time>
                  )}
                </figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>

      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the native dialog owns modal focus and Escape; these handlers add backdrop and arrow-key navigation */}
      <dialog
        aria-labelledby="album-gallery-title"
        className="bg-card text-card-foreground border-border backdrop:bg-overlay shadow-ba m-auto max-h-[92dvh] w-[min(1100px,calc(100vw-1rem))] overflow-hidden rounded-2xl border p-0"
        onClose={() => {
          setActive(null);
          triggerRef.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            dialogRef.current?.close();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          }

          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          }
        }}
        ref={dialogRef}
      >
        <div className="flex max-h-[92dvh] flex-col overflow-hidden">
          <div className="border-border flex items-center justify-between gap-3 border-b px-4 py-3">
            <div className="min-w-0">
              <h2
                className="ba-section-title font-heading text-foreground truncate text-sm font-bold"
                id="album-gallery-title"
              >
                {albumTitle}
              </h2>
              <p aria-live="polite" className="text-muted-foreground text-xs">
                {active === null
                  ? ""
                  : `第 ${active + 1} / ${photos.length} 张`}
              </p>
            </div>
            <button
              aria-label="关闭照片查看"
              className={`${focusRing} border-border bg-card hover:bg-muted inline-flex size-9 shrink-0 items-center justify-center rounded-lg border`}
              onClick={() => {
                dialogRef.current?.close();
              }}
              type="button"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            <div
              className="bg-muted relative touch-pan-y"
              data-slot="album-viewer-stage"
              onTouchCancel={() => {
                touchStartX.current = null;
              }}
              onTouchEnd={(event) => {
                const start = touchStartX.current;
                const end = event.changedTouches[0]?.clientX;

                touchStartX.current = null;

                if (start === null || end === undefined) {
                  return;
                }

                const delta = end - start;

                if (Math.abs(delta) < 48) {
                  return;
                }

                move(delta < 0 ? 1 : -1);
              }}
              onTouchStart={(event) => {
                touchStartX.current = event.touches[0]?.clientX ?? null;
              }}
            >
              {current === null ? null : (
                <div className="relative h-[min(68dvh,720px)] w-full">
                  <MediaImage
                    alt={current.alt}
                    className="object-contain"
                    fill
                    sizes="(min-width: 1100px) 1100px, 100vw"
                    src={current.full}
                  />
                </div>
              )}

              <button
                aria-label="上一张照片"
                className={`${focusRing} bg-card/90 hover:bg-card border-border shadow-ba-control absolute top-1/2 left-3 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border disabled:opacity-40`}
                disabled={active === null || active <= 0}
                onClick={() => {
                  move(-1);
                }}
                type="button"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
              </button>
              <button
                aria-label="下一张照片"
                className={`${focusRing} bg-card/90 hover:bg-card border-border shadow-ba-control absolute top-1/2 right-3 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full border disabled:opacity-40`}
                disabled={active === null || active >= photos.length - 1}
                onClick={() => {
                  move(1);
                }}
                type="button"
              >
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </div>

            {current === null ? null : (
              <div className="border-border flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t px-4 py-3 text-sm">
                {current.title === null ? null : (
                  <span className="font-medium">{current.title}</span>
                )}
                {current.takenAt === null ? null : (
                  <time
                    className="text-muted-foreground text-xs"
                    dateTime={current.takenAt.toISOString()}
                  >
                    {dateFormatter.format(current.takenAt)}
                  </time>
                )}
                {current.description === null ? null : (
                  <p className="text-muted-foreground w-full text-sm">
                    {current.description}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
};
