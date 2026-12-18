import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const CATEGORY_CARDS = [0, 1, 2, 3] as const;
const TAGS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/**
 * Taxonomy index skeleton: two category cards per row on a wide screen, a wrapped run of tag pills
 * below — the same two shapes the page renders.
 *
 * The `(index)` group scopes this boundary to the index: a `loading.tsx` above the detail routes
 * would commit a 200 response before `notFound()` can answer 404.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="taxonomy-loading"
  >
    <span className="sr-only">正在加载分类与标签</span>

    <PageHeadingSkeleton />

    <section className="flex flex-col gap-4">
      <div className="bg-muted h-6 w-16 rounded-md motion-safe:animate-pulse" />
      <div className="grid gap-3 sm:grid-cols-2">
        {CATEGORY_CARDS.map((card) => (
          <div className="ba-content-row flex flex-col gap-2 p-4" key={card}>
            <div className="flex items-center justify-between gap-3">
              <div className="bg-muted h-5 w-24 rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-3 w-10 rounded-md motion-safe:animate-pulse" />
            </div>
            <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </section>

    <section className="flex flex-col gap-4">
      <div className="bg-muted h-6 w-16 rounded-md motion-safe:animate-pulse" />
      <div className="bg-muted/60 h-4 w-48 max-w-full rounded-md motion-safe:animate-pulse" />
      <div className="flex flex-wrap gap-2">
        {TAGS.map((tag) => (
          <div
            className="bg-muted/60 h-7 w-20 rounded-full border motion-safe:animate-pulse"
            key={tag}
          />
        ))}
      </div>
    </section>

    <div className="border-border border-t pt-4">
      <div className="bg-muted h-4 w-56 max-w-full rounded-md motion-safe:animate-pulse" />
    </div>
  </div>
);

export default Loading;
