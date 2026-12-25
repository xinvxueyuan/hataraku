import { PageHeadingSkeleton } from "#src/components/page-heading.tsx";

const PROJECT_CARDS = [0, 1, 2, 3, 4, 5] as const;

/**
 * Project shelf skeleton.
 *
 * The cards keep the cover, title, description and link bands the three-column shelf renders.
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

    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {PROJECT_CARDS.map((card) => (
        <div
          className="bg-card border-border flex flex-col gap-4 rounded-lg border p-4"
          key={card}
        >
          <div className="bg-muted aspect-4/3 w-full rounded-md motion-safe:animate-pulse" />
          <div className="flex flex-col gap-3">
            <div className="bg-muted h-5 w-2/3 rounded-md motion-safe:animate-pulse" />
            <div className="flex flex-col gap-2">
              <div className="bg-muted/60 h-4 w-full rounded-md motion-safe:animate-pulse" />
              <div className="bg-muted/60 h-4 w-3/5 rounded-md motion-safe:animate-pulse" />
            </div>
            <div className="bg-muted/60 h-5 w-14 rounded-full motion-safe:animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default Loading;
