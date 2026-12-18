import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const NOTE_CARDS = [0, 1, 2, 3] as const;

/**
 * Micro-feed skeleton.
 *
 * Each card is the bordered block the feed renders: a date-and-type header row, a short body, and a
 * tag run. The cards keep the 1rem gap and the 1rem padding of the real entry.
 *
 * The `(index)` group scopes this boundary to the list: a `loading.tsx` above the detail routes
 * would commit a 200 response before `notFound()` can answer 404.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="notes-loading"
  >
    <span className="sr-only">正在加载微言</span>

    <PageHeadingSkeleton />

    <div className="flex flex-col gap-3">
      {NOTE_CARDS.map((card) => (
        <div className="ba-content-row flex flex-col gap-3 p-5" key={card}>
          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-muted/60 h-3 w-24 rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-5 w-12 rounded-full motion-safe:animate-pulse" />
          </div>
          <div className="flex flex-col gap-2">
            <div className="bg-muted h-4 w-full rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-4 w-4/5 rounded-md motion-safe:animate-pulse" />
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="bg-muted/60 h-3 w-14 rounded-md motion-safe:animate-pulse" />
            <div className="bg-muted/60 h-3 w-16 rounded-md motion-safe:animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Loading;
