import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const ALBUM_CARDS = [0, 1, 2, 3] as const;

/**
 * Album shelf skeleton. The cover is 16:9 and the card is a link with no border radius of its own —
 * the same frame the album list draws.
 *
 * The `(index)` group scopes this boundary to the shelf: a `loading.tsx` above the detail routes
 * would commit a 200 response before `notFound()` can answer 404.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="albums-loading"
  >
    <span className="sr-only">正在加载相册</span>

    <PageHeadingSkeleton />

    <div className="grid gap-4 sm:grid-cols-2">
      {ALBUM_CARDS.map((card) => (
        <div
          className="surface-panel flex h-full flex-col overflow-hidden"
          key={card}
        >
          <div className="bg-muted aspect-[16/9] w-full motion-safe:animate-pulse" />
          <div className="flex flex-1 flex-col gap-2 p-4">
            <div className="bg-muted h-5 w-1/2 rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 mt-auto h-3 w-1/3 rounded-md motion-safe:animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Loading;
