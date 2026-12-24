import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Badge } from "@hataraku/ui/components/badge";

import { AlbumGallery } from "#src/components/album-gallery.tsx";
import type { GalleryPhoto } from "#src/components/album-gallery.tsx";
import { assetUrl } from "#src/components/asset-url.ts";
import { Breadcrumbs } from "#src/components/breadcrumbs.tsx";
import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { formatDisplayDate } from "#src/components/display-date.ts";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { isMissingContent } from "#src/lib/content-lookup.ts";
import {
  breadcrumbSchema,
  imageGallerySchema,
} from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * One album and its photos.
 *
 * Photos store object keys, not URLs, so the full-size link is resolved here while the thumbnail
 * still goes through `MediaImage` — one resolver, used for both the `href` and the `src`.
 */

const loadAlbumOrNull = cache(async (segment: string) => {
  try {
    return await serverCall.media.albums.byRef({ segment });
  } catch (error) {
    if (isMissingContent(error)) {
      return null;
    }

    throw error;
  }
});

const loadAlbum = async (segment: string) => {
  const album = await loadAlbumOrNull(segment);

  if (album === null) {
    notFound();
  }

  return album;
};

interface PageProps {
  params: Promise<{ segment: string }>;
}

export const generateMetadata = async ({
  params,
}: PageProps): Promise<Metadata> => {
  const { segment } = await params;
  const album = await loadAlbumOrNull(segment);

  if (album === null) {
    return { robots: { follow: false, index: false }, title: "相册不存在" };
  }

  return await pageMetadata({
    description: album.description ?? `${album.title} 的影像集。`,
    path: contentPath("/albums", album),
    title: album.title,
  });
};

const focusRing =
  "rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

const AlbumPage = async ({ params }: PageProps) => {
  const { segment } = await params;
  const [album, origin] = await Promise.all([loadAlbum(segment), siteOrigin()]);

  const photos = album.photos.flatMap((photo): GalleryPhoto[] => {
    const full = assetUrl(photo.imageKey);

    if (full === null) {
      return [];
    }

    return [
      {
        alt: photo.title ?? photo.description ?? `${album.title} 的照片`,
        description: photo.description,
        full,
        height: photo.height,
        id: photo.id,
        takenAt: photo.takenAt,
        thumb: assetUrl(photo.thumbKey) ?? full,
        title: photo.title,
        width: photo.width,
      },
    ];
  });

  const url = new URL(contentPath("/albums", album), origin).href;
  const date = formatDisplayDate(album.date ?? album.publishedAt);
  const dateTime = album.date ?? album.publishedAt?.toISOString();

  const galleryGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      imageGallerySchema({
        description: album.description,
        images: photos.map((photo) => new URL(photo.full, origin).href),
        locale: SITE_LOCALE,
        origin,
        publishedAt: album.publishedAt,
        title: album.title,
        url,
      }),
      breadcrumbSchema({
        items: [
          { name: "首页", url: `${origin}/` },
          { name: "相册", url: `${origin}/albums` },
          { name: album.title, url },
        ],
      }),
    ],
  };

  return (
    <ContentFrame width="reading">
      <JsonLd data={galleryGraph} />
      <header className="flex flex-col gap-2">
        <Breadcrumbs
          items={[
            { href: "/", label: "首页" },
            { href: "/albums", label: "相册" },
            { label: album.title },
          ]}
        />
        <h1 className="section-title font-heading text-foreground text-4xl leading-tight font-bold tracking-tight wrap-anywhere sm:text-5xl">
          <TitleTransition name={`album-title-${album.id}`}>
            <span>{album.title}</span>
          </TitleTransition>
        </h1>
        {album.description === null ? null : (
          <p className="text-muted-foreground">{album.description}</p>
        )}
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {date === null ? null : <time dateTime={dateTime}>{date}</time>}
          <span>{album.photoCount} 张照片</span>
          {album.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </p>
      </header>

      {photos.length === 0 ? (
        <p className="text-muted-foreground surface-panel p-6">
          这本相册还没有照片。照片整理好之后会在这里展开——先回{" "}
          <Link className={`${focusRing} underline`} href="/albums">
            相册列表
          </Link>
          ，或者去{" "}
          <Link className={`${focusRing} underline`} href="/blog/archive">
            归档
          </Link>{" "}
          逛逛。
        </p>
      ) : (
        <AlbumGallery albumTitle={album.title} photos={photos} />
      )}
    </ContentFrame>
  );
};

export default AlbumPage;
