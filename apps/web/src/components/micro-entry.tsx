import Link from "next/link";
import type { ReactNode } from "react";

import { compactLink } from "@hataraku/components/compact-link";
import { focusRing } from "@hataraku/components/focus-ring";
import { Badge } from "@hataraku/ui/components/badge";

import { notesTagPath } from "#src/components/content-path.ts";
import { formatDisplayDate } from "#src/components/display-date.ts";
import { focusRing as surfaceFocusRing } from "#src/components/focus-ring.ts";
import { MediaImage } from "#src/components/media-image.tsx";
import { microTypeLabel } from "#src/lib/content-labels.ts";

/** The fields a micro entry renders; the API row is structurally compatible. */
export interface MicroEntryData {
  content: string;
  imageKeys: string[];
  images: string[];
  music: {
    artist?: string;
    track?: string;
    url?: string;
  } | null;
  publishedAt: Date | null;
  slug: string;
  tags: string[];
  type: string;
}

interface MicroImage {
  key: string | null;
  src: string | null;
}

const imagesOf = (entry: MicroEntryData): MicroImage[] => [
  ...entry.imageKeys.map((key) => ({ key, src: null })),
  ...entry.images
    .filter((src) => src.trim() !== "")
    .map((src) => ({ key: null, src })),
];

/** True when the entry renders at least one image, so a list can preload the first visible one. */
export const hasMicroImages = (entry: MicroEntryData): boolean =>
  imagesOf(entry).length > 0;

/**
 * One micro post: plain text, optional image strip, music link and tags.
 *
 * The text is escaped and rendered in a `whitespace-pre-line` block rather than through MDX — a
 * fragment keeps the line breaks its author typed. The stable `id` makes `/notes#<slug>` a permalink
 * to the entry in the feed.
 */
export const MicroEntry = ({
  entry,
  footer,
  heading = false,
  preload = false,
  standalone = false,
}: {
  entry: MicroEntryData;
  /** Optional content rendered inside the standalone detail card after the entry. */
  footer?: ReactNode;
  /** Render the note itself as the page's h1 (its detail page). */
  heading?: boolean;
  /** Preload the first two images (the grid shows two per row); only the first entry with an image above the fold should ask. */
  preload?: boolean;
  /** Drop the feed separator when the entry is the whole page. */
  standalone?: boolean;
}) => {
  const published = formatDisplayDate(entry.publishedAt);
  const images = imagesOf(entry);
  const { music } = entry;

  const musicTitle =
    music === null || music === undefined
      ? ""
      : [music.track, music.artist]
          .filter((part): part is string => Boolean(part))
          .join(" — ");

  return (
    <article
      className={
        standalone
          ? "border-border bg-card text-card-foreground shadow-surface rounded-card flex flex-col gap-4 border p-5 wrap-anywhere sm:p-8"
          : "content-row flex flex-col gap-3 p-5 wrap-anywhere"
      }
      id={entry.slug}
    >
      <header className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
        {entry.publishedAt === null ? (
          <span>未标注时间</span>
        ) : (
          <Link
            className={`${focusRing} hover:underline hover:underline-offset-4`}
            href={`/notes/${entry.slug}`}
          >
            <time dateTime={entry.publishedAt.toISOString()}>{published}</time>
          </Link>
        )}
        <Badge variant="secondary">{microTypeLabel(entry.type)}</Badge>
        {musicTitle === "" ? null : (
          <span className="text-muted-foreground">♪ {musicTitle}</span>
        )}
      </header>

      {heading ? (
        <h1 className="section-title font-heading text-foreground text-3xl leading-tight font-bold tracking-tight whitespace-pre-line">
          {entry.content}
        </h1>
      ) : (
        <p className="text-base leading-relaxed whitespace-pre-line">
          {entry.content}
        </p>
      )}

      {music?.url === undefined ? null : (
        <p className="text-xs">
          <a
            className={`${compactLink} underline underline-offset-4`}
            href={music.url}
            rel="noopener noreferrer"
            target="_blank"
          >
            收听这首
          </a>
        </p>
      )}

      {images.length === 0 ? null : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {images.map((image, index) => (
            <li
              className="bg-muted border-border relative aspect-4/3 overflow-hidden rounded-lg border"
              key={image.key ?? image.src ?? String(index)}
            >
              <MediaImage
                alt={`${entry.slug} 的配图 ${index + 1}`}
                assetKey={image.key}
                className="object-cover"
                fill
                preload={preload && index < 2}
                sizes="(min-width: 640px) 33vw, 50vw"
                src={image.src}
              />
            </li>
          ))}
        </ul>
      )}

      {entry.tags.length === 0 ? null : (
        <ul className="flex flex-wrap gap-2">
          {entry.tags.map((tag) => (
            <li key={tag}>
              <Link
                className={`${surfaceFocusRing} label-chip hover:border-border inline-flex min-h-6 max-w-full items-center`}
                href={notesTagPath(tag)}
              >
                #{tag}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {standalone ? footer : null}
    </article>
  );
};
