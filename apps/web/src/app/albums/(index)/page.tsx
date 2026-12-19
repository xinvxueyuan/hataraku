import Link from "next/link";

import { Pager } from "@hataraku/components/pager";
import { Badge } from "@hataraku/ui/components/badge";
import { Images } from "@hataraku/ui/icons";

import { ContentFrame } from "#src/components/content-frame.tsx";
import { contentPath } from "#src/components/content-path.ts";
import { MediaImage } from "#src/components/media-image.tsx";
import { PageHeading } from "#src/components/page-heading.tsx";
import { pageMetadata } from "#src/components/page-metadata.ts";
import { absoluteUrl, SITE_LOCALE, siteOrigin } from "#src/components/site.ts";
import { JsonLd } from "#src/components/structured-data.tsx";
import { TitleTransition } from "#src/components/title-transition.tsx";
import { readPage } from "#src/lib/search-params.ts";
import type { SearchParam } from "#src/lib/search-params.ts";
import { collectionPageSchema } from "#src/lib/structured-data.ts";
import type { JsonLdDocument } from "#src/lib/structured-data.ts";
import { serverCall } from "#src/server/query.ts";

/**
 * Albums, newest first.
 *
 * A cover is a bare object key; `MediaImage` resolves it through the configured media host.
 */

export const generateMetadata = async () => {
  const metadata = await pageMetadata({
    description: "生活碎片与视觉练习的影像集。",
    path: "/albums",
    title: "相册",
  });

  return metadata;
};

const PAGE_SIZE = 12;

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeZone: "Asia/Shanghai",
});

type Album = Awaited<
  ReturnType<typeof serverCall.media.albums.list>
>["items"][number];

const formatDate = (album: Album): string | null => {
  if (album.date !== null) {
    const parsed = new Date(`${album.date}T00:00:00Z`);

    return Number.isNaN(parsed.getTime())
      ? album.date
      : dateFormatter.format(parsed);
  }

  return album.publishedAt === null
    ? null
    : dateFormatter.format(album.publishedAt);
};

interface PageProps {
  searchParams: Promise<{ page?: SearchParam }>;
}

const focusRing =
  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none";

const AlbumCard = ({ album, preload }: { album: Album; preload: boolean }) => {
  const date = formatDate(album);
  const dateTime = album.date ?? album.publishedAt?.toISOString();
  const coverSource = album.coverKey;

  return (
    <Link
      className="ba-card group flex h-full flex-col overflow-hidden"
      href={contentPath("/albums", album)}
    >
      <span className="bg-muted relative block aspect-[16/9] overflow-hidden">
        <MediaImage
          alt={album.title}
          assetKey={album.coverKey}
          className="object-cover"
          fill
          preload={preload}
          sizes="(min-width: 1280px) 32rem, (min-width: 640px) 50vw, 100vw"
        />
        {coverSource === null || coverSource === "" ? (
          <span
            aria-hidden="true"
            className="text-muted-foreground absolute inset-0 flex items-center justify-center"
          >
            <Images className="size-8" />
          </span>
        ) : null}
      </span>
      <span className="flex flex-1 flex-col gap-2 p-4">
        <span className="font-heading group-hover:text-ring text-xl font-bold tracking-tight">
          <TitleTransition name={`album-title-${album.id}`}>
            <span>{album.title}</span>
          </TitleTransition>
        </span>
        {album.description === null ? null : (
          <span className="text-muted-foreground line-clamp-2 text-sm">
            {album.description}
          </span>
        )}
        <span className="text-muted-foreground mt-auto flex flex-wrap items-center gap-2 text-xs">
          {date === null ? null : <time dateTime={dateTime}>{date}</time>}
          {album.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </span>
      </span>
    </Link>
  );
};

const AlbumsPage = async ({ searchParams }: PageProps) => {
  const { page: rawPage } = await searchParams;
  const page = readPage(rawPage);

  const [result, origin] = await Promise.all([
    serverCall.media.albums.list({
      page,
      pageSize: PAGE_SIZE,
    }),
    siteOrigin(),
  ]);

  const url = absoluteUrl(origin, "/albums");

  const preloadIndex = result.items.findIndex(
    (album) => album.coverKey !== null && album.coverKey.trim() !== ""
  );

  const albumsGraph: JsonLdDocument = {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageSchema({
        description: "生活碎片与视觉练习的影像集。",
        items: result.items.map((album) => ({
          name: album.title,
          url: absoluteUrl(origin, contentPath("/albums", album)),
        })),
        locale: SITE_LOCALE,
        origin,
        title: "相册",
        totalItems: result.total,
        url,
      }),
    ],
  };

  return (
    <ContentFrame>
      <JsonLd data={albumsGraph} />
      <PageHeading
        description={`${result.total} 本影像集，按拍摄日期从新到旧排列。`}
        title="相册"
      />

      {result.items.length === 0 ? (
        <p className="text-muted-foreground ba-card max-w-2xl p-6 leading-relaxed">
          {result.total === 0 ? (
            <>
              还没有相册。整理好第一组照片后，它会出现在这里——先去{" "}
              <Link className={`${focusRing} underline`} href="/blog/archive">
                归档
              </Link>{" "}
              逛逛，或者回到{" "}
              <Link className={`${focusRing} underline`} href="/">
                首页
              </Link>
              。
            </>
          ) : (
            <>
              这一页没有相册了。{" "}
              <Link className={`${focusRing} underline`} href="/albums">
                回到第一页
              </Link>
              。
            </>
          )}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2" data-slot="album-list">
          {result.items.map((album, index) => (
            <li key={album.id}>
              <AlbumCard album={album} preload={index === preloadIndex} />
            </li>
          ))}
        </ul>
      )}

      <Pager
        currentPage={result.page}
        hrefFor={(target) =>
          target <= 1 ? "/albums" : `/albums?page=${target}`
        }
        label="相册分页"
        totalPages={result.totalPages}
      />
    </ContentFrame>
  );
};

export default AlbumsPage;
