import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const PROJECT_CARDS = [0, 1, 2, 3] as const;

/**
 * Project shelf skeleton.
 *
 * The cards are a 16:9 cover, a title row with two badges, a description, and a link row — the exact
 * four bands the shelf card renders in two columns.
 *
 * The `(index)` group scopes this boundary to the shelf: a `loading.tsx` above the detail routes
 * would commit a 200 response before `notFound()` can answer 404.
 */
const Loading = () => (
  <div
    aria-busy="true"
    className="mx-auto flex w-full max-w-5xl flex-col gap-10"
    data-slot="projects-loading"
  >
    <span className="sr-only">正在加载项目</span>

    <PageHeadingSkeleton />

    <div className="flex flex-col gap-3">
      {PROJECT_CARDS.map((card) => (
        <div
          className="ba-content-row grid gap-5 p-5 sm:grid-cols-[14rem_minmax(0,1fr)] sm:p-6"
          key={card}
        >
          <div className="bg-muted border-border aspect-video w-full rounded-lg border motion-safe:animate-pulse" />
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="bg-muted h-5 w-2/3 rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-5 w-14 shrink-0 rounded-full motion-safe:animate-pulse" />
            </div>
            <div className="flex flex-col gap-2">
              <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-4 w-3/5 rounded-md motion-safe:animate-pulse" />
            </div>
            <div className="mt-auto flex flex-wrap gap-2">
              <div className="bg-muted/60 h-5 w-12 rounded-full motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-4 w-16 rounded-md motion-safe:animate-pulse" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Loading;
