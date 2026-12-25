import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const CARDS = [0, 1, 2, 3, 4, 5] as const;

/**
 * Article list skeleton.
 *
 * The grid keeps the year rail, the lead card span and the compact card rhythm the real list
 * renders.
 *
 * The `(index)` group scopes this boundary to the list: a `loading.tsx` above the detail routes
 * would commit a 200 response before `notFound()` can answer 404.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="blog-loading"
  >
    <span className="sr-only">正在加载文章列表</span>

    <PageHeadingSkeleton />

    <div className="grid gap-4 md:grid-cols-[7rem_minmax(0,1fr)] md:gap-6">
      <div className="bg-muted h-4 w-14 rounded-md motion-safe:animate-pulse" />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {CARDS.map((card) => (
          <div
            className={`bg-card border-border h-44 rounded-lg border p-5 ${
              card === 0 ? "md:col-span-2" : ""
            }`}
            key={card}
          >
            <div className="flex flex-col gap-3">
              <div className="bg-muted/60 h-3 w-28 rounded-md motion-safe:animate-pulse" />
              <div
                className={`bg-muted rounded-md motion-safe:animate-pulse ${
                  card === 0 ? "h-8 w-3/5" : "h-6 w-4/5"
                }`}
              />
              <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-3 w-2/5 rounded-md motion-safe:animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>

    <div className="flex items-center justify-between border-t pt-4">
      <div className="bg-muted h-4 w-16 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted h-4 w-24 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted h-4 w-16 rounded-md motion-safe:animate-pulse" />
    </div>
  </div>
);

export default Loading;
